"""Parser package — import modules to trigger registration and export parser classes."""

from .email import EmlParser, MsgParser
from .html_parser import BeautifulSoupHtmlParser, MarkItDownHtmlParser
from .image import DoclingImageParser, TesseractImageParser
from .office import (
    DoclingOfficeParser,
    KreuzbergOfficeParser,
    MarkItDownOfficeParser,
)
from .pdf import DoclingPdfOcrParser, DoclingPdfParser, MarkItDownPdfParser, PypdfiumParser
from .text import CsvParser, JsonParser, PlainTextParser, XmlParser

__all__ = [
    "BeautifulSoupHtmlParser",
    "CsvParser",
    "DoclingImageParser",
    "DoclingOfficeParser",
    "DoclingPdfOcrParser",
    "DoclingPdfParser",
    "EmlParser",
    "JsonParser",
    "KreuzbergOfficeParser",
    "MarkItDownHtmlParser",
    "MarkItDownOfficeParser",
    "MarkItDownPdfParser",
    "MsgParser",
    "PlainTextParser",
    "PypdfiumParser",
    "TesseractImageParser",
    "XmlParser",
]
