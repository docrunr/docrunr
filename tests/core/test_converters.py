"""Tests for parser converter helpers."""

from __future__ import annotations

import os
from io import BytesIO
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import call, patch

import pytest
from docrunr.parsers._converters import (
    _ensure_tessdata_prefix,
    _find_tessdata_dir,
    _select_tesseract_language,
    get_docling_pdf_converter,
    parse_image_with_tesseract,
    parse_pdf_with_docling,
    parse_with_kreuzberg,
    preprocess_image_for_ocr,
)
from PIL import Image, ImageDraw


class TestDoclingPdfConverter:
    def test_builds_fast_tableformer_and_respects_ocr_flag(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        from docling.datamodel.pipeline_options import TableFormerMode

        monkeypatch.setattr("docrunr.parsers._converters._docling_pdf_converters", {})

        with (
            patch("docling.document_converter.DocumentConverter") as mock_converter,
            patch("docling.document_converter.PdfFormatOption") as mock_format,
        ):
            mock_converter.side_effect = lambda **_kwargs: object()

            first = get_docling_pdf_converter(ocr=False)
            second = get_docling_pdf_converter(ocr=False)
            assert first is second
            assert mock_converter.call_count == 1
            opts_false = mock_format.call_args.kwargs["pipeline_options"]
            assert opts_false.do_ocr is False
            assert opts_false.table_structure_options.mode == TableFormerMode.FAST

            third = get_docling_pdf_converter(ocr=True)
            fourth = get_docling_pdf_converter(ocr=True)
            assert third is fourth
            assert third is not first
            assert mock_converter.call_count == 2
            opts_true = mock_format.call_args.kwargs["pipeline_options"]
            assert opts_true.do_ocr is True
            assert opts_true.table_structure_options.mode == TableFormerMode.FAST

    def test_get_docling_pdf_converter_is_thread_safe(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        import time
        from concurrent.futures import ThreadPoolExecutor

        monkeypatch.setattr("docrunr.parsers._converters._docling_pdf_converters", {})

        def _slow_ctor(**_kwargs: object) -> object:
            time.sleep(0.02)
            return object()

        with (
            patch("docling.document_converter.DocumentConverter", side_effect=_slow_ctor) as mock_c,
            patch("docling.document_converter.PdfFormatOption"),
            ThreadPoolExecutor(max_workers=8) as pool,
        ):
            results = list(pool.map(lambda _: get_docling_pdf_converter(ocr=False), range(8)))

        assert mock_c.call_count == 1
        assert len({id(r) for r in results}) == 1

    def test_parse_pdf_with_docling_raises_on_empty(self, tmp_path: Path) -> None:
        sample = tmp_path / "empty.pdf"
        sample.write_bytes(b"%PDF-1.4\n")
        converter = SimpleNamespace(
            convert=lambda _path: SimpleNamespace(
                document=SimpleNamespace(export_to_markdown=lambda: "   ")
            )
        )

        with (
            patch(
                "docrunr.parsers._converters.get_docling_pdf_converter",
                return_value=converter,
            ),
            pytest.raises(ValueError, match="Docling returned empty content"),
        ):
            parse_pdf_with_docling(sample, ocr=False)


class TestKreuzbergConverter:
    def test_requests_markdown_output_format(self, tmp_path: Path) -> None:
        sample = tmp_path / "legacy.doc"
        sample.write_text("dummy", encoding="utf-8")

        cfg = object()
        result = SimpleNamespace(content="# Heading\n\nBody")

        with (
            patch("kreuzberg.ExtractionConfig", return_value=cfg) as mock_config,
            patch("kreuzberg.extract_file_sync", return_value=result) as mock_extract,
        ):
            text = parse_with_kreuzberg(sample, "application/msword")

        assert text == "# Heading\n\nBody"
        mock_config.assert_called_once_with(output_format="markdown")
        mock_extract.assert_called_once_with(str(sample), "application/msword", config=cfg)

    def test_raises_on_empty_kreuzberg_output(self, tmp_path: Path) -> None:
        sample = tmp_path / "legacy.doc"
        sample.write_text("dummy", encoding="utf-8")

        with (
            patch("kreuzberg.ExtractionConfig", return_value=object()),
            patch("kreuzberg.extract_file_sync", return_value=SimpleNamespace(content="   ")),
            pytest.raises(ValueError, match="Kreuzberg returned empty content"),
        ):
            parse_with_kreuzberg(sample, "application/msword")

    def test_falls_back_when_output_format_is_unsupported(self, tmp_path: Path) -> None:
        sample = tmp_path / "legacy.doc"
        sample.write_text("dummy", encoding="utf-8")

        cfg = object()
        result = SimpleNamespace(content="plain text")
        config_side_effect = [TypeError("old API"), cfg]

        with (
            patch("kreuzberg.ExtractionConfig", side_effect=config_side_effect) as mock_config,
            patch("kreuzberg.extract_file_sync", return_value=result) as mock_extract,
        ):
            text = parse_with_kreuzberg(sample, "application/msword")

        assert text == "plain text"
        assert mock_config.call_args_list == [call(output_format="markdown"), call()]
        mock_extract.assert_called_once_with(str(sample), "application/msword", config=cfg)


def _png_info(data: bytes) -> tuple[tuple[int, int], str]:
    with Image.open(BytesIO(data)) as img:
        return img.size, img.mode


def _save_rgb(
    path: Path, size: tuple[int, int], color: tuple[int, int, int] = (255, 255, 255)
) -> None:
    Image.new("RGB", size, color).save(path)


def _clear_tessdata_env(monkeypatch: pytest.MonkeyPatch) -> None:
    """Ensure TESSDATA_PREFIX is unset for the test and restored on teardown."""
    monkeypatch.setenv("TESSDATA_PREFIX", "")
    monkeypatch.delenv("TESSDATA_PREFIX")


class TestTessdataPrefix:
    def test_does_not_overwrite_existing_env(self, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setenv("TESSDATA_PREFIX", "/already/set")
        assert _ensure_tessdata_prefix() == "/already/set"

    def test_skips_directory_without_traineddata(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        _clear_tessdata_env(monkeypatch)
        empty = tmp_path / "empty"
        empty.mkdir()
        good = tmp_path / "good"
        good.mkdir()
        (good / "eng.traineddata").write_bytes(b"data")

        with patch("docrunr.parsers._converters._TESSDATA_CANDIDATES", (empty, good)):
            assert _ensure_tessdata_prefix() == str(good)

    def test_returns_none_when_no_traineddata(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        _clear_tessdata_env(monkeypatch)
        empty = tmp_path / "empty"
        empty.mkdir()
        with patch("docrunr.parsers._converters._TESSDATA_CANDIDATES", (empty,)):
            assert _ensure_tessdata_prefix() is None

    def test_find_does_not_mutate_env(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        _clear_tessdata_env(monkeypatch)
        good = tmp_path / "good"
        good.mkdir()
        (good / "eng.traineddata").write_bytes(b"data")
        with patch("docrunr.parsers._converters._TESSDATA_CANDIDATES", (good,)):
            assert _find_tessdata_dir() == good
        assert "TESSDATA_PREFIX" not in os.environ

    def test_language_resolves_parent_tessdata_prefix(self, tmp_path: Path) -> None:
        prefix = tmp_path / "tesseract"
        tessdata = prefix / "tessdata"
        tessdata.mkdir(parents=True)
        (tessdata / "eng.traineddata").write_bytes(b"data")
        assert _select_tesseract_language(str(prefix)) == "eng"
        (tessdata / "nld.traineddata").write_bytes(b"data")
        assert _select_tesseract_language(str(prefix)) == "eng+nld"


class TestImagePreprocess:
    def test_converts_to_grayscale(self, tmp_path: Path) -> None:
        sample = tmp_path / "color.png"
        _save_rgb(sample, (80, 60), (12, 34, 200))
        size, mode = _png_info(preprocess_image_for_ocr(sample))
        assert mode == "L"
        assert size == (160, 120)

    def test_flattens_alpha_onto_white(self, tmp_path: Path) -> None:
        sample = tmp_path / "alpha.png"
        img = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
        ImageDraw.Draw(img).rectangle((8, 8, 23, 23), fill=(10, 10, 10, 255))
        img.save(sample)

        data = preprocess_image_for_ocr(sample)
        with Image.open(BytesIO(data)) as out:
            assert out.mode == "L"
            assert out.getpixel((0, 0)) == 255
            assert out.getpixel((32, 32)) < 40

    def test_upscales_small_images_2x(self, tmp_path: Path) -> None:
        sample = tmp_path / "small.png"
        _save_rgb(sample, (400, 200))
        size, _mode = _png_info(preprocess_image_for_ocr(sample))
        assert size == (800, 400)

    def test_does_not_upscale_large_images(self, tmp_path: Path) -> None:
        sample = tmp_path / "large.png"
        _save_rgb(sample, (1200, 800))
        size, _mode = _png_info(preprocess_image_for_ocr(sample))
        assert size == (1200, 800)

    def test_does_not_downscale_large_scans(self, tmp_path: Path) -> None:
        sample = tmp_path / "scan.png"
        _save_rgb(sample, (2400, 3200))
        size, _mode = _png_info(preprocess_image_for_ocr(sample))
        assert size == (2400, 3200)

    def test_caps_upscale_factor_at_2000px(self, tmp_path: Path) -> None:
        sample = tmp_path / "banner.png"
        _save_rgb(sample, (1800, 200))
        size, _mode = _png_info(preprocess_image_for_ocr(sample))
        assert size == (2000, 222)


class TestTesseractImageConverter:
    def test_calls_extract_bytes_sync_with_tesseract_ocr(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        tessdata = tmp_path / "tessdata"
        tessdata.mkdir()
        (tessdata / "eng.traineddata").write_bytes(b"data")
        (tessdata / "nld.traineddata").write_bytes(b"data")
        monkeypatch.setenv("TESSDATA_PREFIX", str(tessdata))

        sample = tmp_path / "shot.png"
        _save_rgb(sample, (64, 48))
        cfg = object()
        result = SimpleNamespace(content="Hello OCR")

        with (
            patch("kreuzberg.OcrConfig", return_value="ocr") as mock_ocr,
            patch("kreuzberg.ExtractionConfig", return_value=cfg) as mock_config,
            patch("kreuzberg.extract_bytes_sync", return_value=result) as mock_extract,
        ):
            text = parse_image_with_tesseract(sample)

        assert text == "Hello OCR"
        mock_ocr.assert_called_once_with(backend="tesseract", language="eng+nld")
        mock_config.assert_called_once_with(
            output_format="plain",
            use_cache=False,
            ocr="ocr",
        )
        args, kwargs = mock_extract.call_args
        assert args[1] == "image/png"
        assert kwargs["config"] is cfg
        assert isinstance(args[0], bytes)
        assert args[0].startswith(b"\x89PNG\r\n\x1a\n")

    def test_falls_back_to_eng_when_nld_traineddata_missing(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        tessdata = tmp_path / "tessdata"
        tessdata.mkdir()
        (tessdata / "eng.traineddata").write_bytes(b"data")
        monkeypatch.setenv("TESSDATA_PREFIX", str(tessdata))

        sample = tmp_path / "shot.png"
        _save_rgb(sample, (64, 48))

        with (
            patch("kreuzberg.OcrConfig", return_value="ocr") as mock_ocr,
            patch("kreuzberg.ExtractionConfig", return_value=object()) as mock_config,
            patch("kreuzberg.extract_bytes_sync", return_value=SimpleNamespace(content="Hello")),
        ):
            text = parse_image_with_tesseract(sample)

        assert text == "Hello"
        mock_ocr.assert_called_once_with(backend="tesseract", language="eng")
        mock_config.assert_called_once_with(
            output_format="plain",
            use_cache=False,
            ocr="ocr",
        )

    def test_raises_on_empty_tesseract_output(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        _clear_tessdata_env(monkeypatch)
        sample = tmp_path / "shot.png"
        _save_rgb(sample, (64, 48))

        with (
            patch("kreuzberg.OcrConfig", return_value="ocr"),
            patch("kreuzberg.ExtractionConfig", return_value=object()),
            patch("kreuzberg.extract_bytes_sync", return_value=SimpleNamespace(content="   ")),
            pytest.raises(ValueError, match="Tesseract OCR returned empty content"),
        ):
            parse_image_with_tesseract(sample)
