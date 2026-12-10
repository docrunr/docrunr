# DocRunr Specification

**You give it a document. It gives you Markdown and chunks. That's it.**

---

## 1. What DocRunr Is

DocRunr is a predictable document processing toolkit that converts documents into Markdown and structured text chunks ready for RAG pipelines. It works as a CLI, a Python library, and a scalable RabbitMQ worker with a bundled UI. An optional local public HTTP API (`docrunr-api`) is available for application integrations that prefer HTTP over publishing to RabbitMQ directly.

It detects the file type, picks the best extraction strategy, cleans the Markdown, and splits it into structure-aware chunks. Zero configuration. No tuning. No knobs. It just works.

```
docrunr report.pdf  →  report.md + report.json
```

---

## 2. What DocRunr Is Not

- A configurable pipeline framework
- An embedding engine or vector store
- An LLM-powered extraction tool
- A document editor or management system

Core document extraction is local. No hosted APIs. No telemetry. No LLM calls. Just solid engineering around document conversion and chunking.

---

## 3. Design Principles

**Simplicity.** One command. Minimal interface. The tool is smart so the user doesn't have to be.

**Predictability.** Same input, same output. Always.

**Reliability.** Extraction recovers automatically from failures. The user never sees a fallback — they see clean output.

**Opinionated defaults.** No tuning dials. The defaults are the right answer.

**Composability.** Output is plain Markdown and JSON. Pipe it anywhere.

---

## 4. Guarantees

These are promises DocRunr makes. They do not change without a major version bump.

1. **Identical inputs always produce identical outputs.**
2. **One bad file never crashes a batch.**
3. **Core extraction is local.** No hosted APIs or telemetry are involved in document conversion. The worker may still talk to configured infrastructure such as RabbitMQ or MinIO.
4. **Extraction fallbacks are automatic.** Parser failures do not expose stack traces in normal user flows; if every parser fails, the file is reported as failed.
5. **Output is always valid UTF-8 Markdown.**
6. **JSON schema is stable.** Downstream consumers can rely on the shape.

---

## 5. Supported Formats

DocRunr supports every file type that its extraction engines can handle. The full list:

| Category     | Formats                                           |
| ------------ | ------------------------------------------------- |
| PDF          | `.pdf`                                            |
| Office       | `.docx`, `.doc`, `.pptx`, `.ppt`, `.xlsx`, `.xls` |
| OpenDocument | `.odt`, `.ods`, `.odp`                            |
| Web          | `.html`, `.htm`                                   |
| Text         | `.txt`, `.md`, `.csv`, `.json`, `.xml`            |
| Email        | `.eml`, `.msg`                                    |
| Images       | `.jpg`, `.jpeg`, `.png`, `.tiff`, `.bmp`          |

Images are OCR'd first with Tesseract via Kreuzberg (English + Dutch). Docling is the fallback when Tesseract is missing, fails, or scores below the quality gate.

File type detection is content-based via Magika, not extension-based.

Unsupported files are skipped with a clear message.

---

## 6. CLI

### Usage

```
docrunr <input>
```

`<input>` is a file or a directory. That's the entire interface.

```
docrunr report.pdf
docrunr ./documents/
```

### Options

| Option      | Short | Description                                |
| ----------- | ----- | ------------------------------------------ |
| `--out`     | `-o`  | Output directory (default: next to input)  |
| `--verbose` | `-v`  | Show extraction details and timing         |
| `--report`  | `-r`  | Write a batch report JSON to output dir    |
| `--workers` | `-w`  | Parallel workers for batch (0 = auto/CPUs) |
| `--include` | `-i`  | Filter files by name, extension, or glob   |

When processing a directory, the output mirrors the input directory structure.

### Exit Codes

| Code | Meaning                     |
| ---- | --------------------------- |
| 0    | All files processed         |
| 1    | Some files failed           |
| 2    | Fatal error or bad argument |

---

## 7. Output

For each input document, DocRunr writes two files:

### Markdown

`<name>.md` — cleaned, normalized Markdown. This is the primary output.

### Chunks JSON

`<name>.json` — structured, retrieval-ready chunks.

```json
{
  "docrunr_version": "0.0.0",
  "source": "article.html",
  "content_hash": "sha256:5b31a8f2f0c4f8f4f17685c2b9b0fbb0f3cb2a4e4db31a9ed8097282b8e5e6f0",
  "mime_type": "text/html",
  "size_bytes": 824,
  "parser": "BeautifulSoupHtmlParser",
  "duration_seconds": 0.18,
  "total_tokens": 42,
  "total_chars": 141,
  "content": "# Introduction\n\nDocRunr emits predictable chunks.\n\n\n## Methods\n\nChunking follows heading boundaries.\n\n\n## Conclusion\n\nOutput stays stable across runs.\n",
  "chunks": [
    {
      "chunk_index": 0,
      "text": "# Introduction\n\nDocRunr emits predictable chunks.",
      "start_offset": 0,
      "end_offset": 50,
      "section_path": ["Introduction"],
      "token_count": 14,
      "char_count": 50
    },
    {
      "chunk_index": 1,
      "text": "## Methods\n\nChunking follows heading boundaries.",
      "start_offset": 52,
      "end_offset": 98,
      "section_path": ["Introduction", "Methods"],
      "token_count": 13,
      "char_count": 46
    },
    {
      "chunk_index": 2,
      "text": "## Conclusion\n\nOutput stays stable across runs.",
      "start_offset": 100,
      "end_offset": 145,
      "section_path": ["Introduction", "Conclusion"],
      "token_count": 15,
      "char_count": 45
    }
  ]
}
```

The JSON schema is stable. Build on it.

Chunk object contract:

- `chunk_index`: zero-based, stable order in output
- `text`: chunk payload from cleaned Markdown
- `start_offset`: inclusive character offset of `text` within top-level `content`
- `end_offset`: exclusive character offset of `text` within top-level `content`
- `section_path`: ordered heading ancestry from top-level to deepest/current heading
- `token_count`: token count for `text`
- `char_count`: character count for `text`

`section_path` notes:

- Always present on every chunk.
- Chunks before the first heading use `[]`.
- The last element is the chunk's most specific local section.

Offset notes:

- Offsets are measured against the cleaned Markdown in the top-level `content` field.
- `content[start_offset:end_offset] == text` for each chunk.
- Offsets are deterministic across repeated runs for identical cleaned input.

### Batch Report

When `--report` is passed and processing a directory, DocRunr writes `_report.json`:

```json
{
  "total": 10,
  "succeeded": 9,
  "failed": 1,
  "duration_seconds": 12.4,
  "files": [
    { "file": "report.pdf", "status": "ok", "chunks": 12, "tokens": 4830 },
    { "file": "broken.docx", "status": "error", "error": "corrupt file" }
  ]
}
```

---

## 8. Processing Pipeline

```
Input file
  ↓
File type detection (Magika)
  ↓
Parser selection (registry lookup + fallback chain)
  ↓
Extraction (document → raw Markdown)
  ↓
Markdown cleaning (normalize whitespace, headers, tables, lists)
  ↓
Chunk generation (structure-based, paragraph-aware)
  ↓
Output (.md + .json)
```

Every stage is predictable. No randomness. No hosted APIs. Core extraction stays local.

---

## 9. Parser Registry

Parsers are registered via a decorator. Each parser declares which MIME types it handles and a priority. For each file type, DocRunr tries parsers in priority order until one produces acceptable output.

```python
@register_parser(mime_types=["application/pdf"], priority=10)
class DoclingPdfParser(BaseParser):
    def parse(self, path: Path) -> str:
        """Returns Markdown. Raises on failure."""
        ...
```

The parser contract is intentionally simple:

- **Input:** a file path
- **Output:** a Markdown string
- **Failure:** raise an exception

If a parser fails, the next one runs. If all fail, the file is recorded as failed. The user never picks a parser — the registry handles it.

Image MIME types try `TesseractImageParser` first (priority 5), then `DoclingImageParser` (priority 10), the same fallback pattern as Kreuzberg-first Office extraction.

PDFs first try `DoclingPdfParser` (priority 10, digital / no OCR) and automatically fall back to `DoclingPdfOcrParser` (priority 15, with OCR) on empty or low-quality output, followed by `PypdfiumParser` and `MarkItDownPdfParser`.

---

## 10. Quality Gate

After each extraction attempt, DocRunr scores the output with fast heuristics:

- Minimum text length
- Printable character ratio
- Whitespace density
- Repeated content detection

If the score is below threshold, the next parser in the chain runs. If every parser scores below threshold, the best result is used. Something is always better than nothing.

---

## 11. Markdown Cleaning

Deterministic cleanup rules applied to every extraction:

- Whitespace normalization (collapse blank lines, strip trailing spaces)
- Header hierarchy repair (ensure proper nesting)
- Page number and header/footer removal
- List formatting normalization
- Table cleanup
- Unicode normalization

**Rule:** If a transformation changes _what information_ is present, it doesn't belong here. Cleaning changes _how_ information is formatted, not _what_ it says.

---

## 12. Chunk Generation

After cleaning, DocRunr splits content into retrieval-ready chunks.

**Strategy: structure-based, paragraph-aware.**

Chunks are split at structural boundaries in this order of preference:

1. Headings (each section becomes a chunk or set of chunks)
2. Paragraphs (natural break points within sections)
3. Sentence boundaries (only when a section exceeds token budget)

| Parameter         | Value      |
| ----------------- | ---------- |
| Target size       | 300 tokens |
| Hard max          | 450 tokens |
| Token counter     | tiktoken   |
| Recommended floor | 200 tokens |

No overlap. No sliding window. Structure-preserving splits only.

Token windows keep growing. Keeping chunks aligned to document structure is more valuable than optimizing for a specific window size. When a paragraph is short, it rolls into the next chunk. When a heading starts, a new chunk starts.

---

## 13. Dependencies

Dependencies are expected to use permissive licenses suitable for redistribution in this project (for example Apache 2.0, MIT, or BSD-style licenses).

### Core

| Library          | Purpose                                              | License    |
| ---------------- | ---------------------------------------------------- | ---------- |
| `docling`        | Layout-aware parsing; image OCR fallback             | MIT        |
| `markitdown`     | PPTX, Office/PDF/HTML fallback, MSG                  | MIT        |
| `kreuzberg`      | DOCX, XLSX, legacy Office + ODF; Tesseract image OCR | MIT        |
| `pillow`         | Image preprocess for OCR                             | HPND       |
| `magika`         | Content-based type detection                         | Apache 2.0 |
| `pypdfium2`      | Fast PDF text extraction                             | Apache 2.0 |
| `tiktoken`       | Token counting                                       | MIT        |
| `beautifulsoup4` | HTML parsing                                         | MIT        |
| `typer`          | CLI framework                                        | MIT        |
| `rich`           | Terminal output and progress                         | MIT        |

### Worker

| Library             | Purpose                      | License    |
| ------------------- | ---------------------------- | ---------- |
| `pika`              | RabbitMQ client              | BSD        |
| `pydantic-settings` | Env-based configuration      | MIT        |
| `boto3`             | S3-compatible storage (opt.) | Apache 2.0 |

**Package management:** uv

Docker and CI install system `tesseract-ocr` plus `tesseract-ocr-eng` and `tesseract-ocr-nld` language data (no `.traineddata` files in git). `TESSDATA_PREFIX` points Kreuzberg's bundled `libtesseract` at that tessdata directory.

If a parser's dependency is not installed, that parser is skipped silently. No import errors. No crashes.

---

## 14. Logging

**Default:** quiet. One line per file processed.

**Verbose (`--verbose`):** parser attempts, quality scores, fallback decisions, timing, token counts.

Two modes. That's enough.

---

## 15. Error Handling

DocRunr handles gracefully:

- Corrupted documents
- Unsupported file types
- Parser library failures
- Empty content
- Permission errors

Failed files are skipped with a message. They never crash the batch.

---

## 16. Python Library

```python
from docrunr import convert

result = convert("report.pdf")

result.markdown   # cleaned Markdown string
result.chunks     # list of Chunk objects
```

The library mirrors CLI behavior exactly. Same input, same output, same predictability. This is the in-process `docrunr` package, not the HTTP gateway in section 24.

---

## 17. Project Structure

The layout is **package- and directory-oriented**. Individual Python modules may be split, merged, or renamed as implementation evolves; what matters is where responsibilities live, not a fixed list of `.py` files.

```
docrunr/
├── pyproject.toml                 # uv workspace root
├── uv.lock
│
├── core/                          # CLI + library package (`docrunr` on PyPI paths)
│   ├── pyproject.toml
│   └── src/docrunr/               # Public API, CLI, pipeline (detect → parse → clean → chunk)
│       ├── parsers/               # Format parsers, registry, shared converter helpers
│       └── py.typed
│
├── runtime/                       # Shared lightweight storage and messaging primitives
│
├── api/                           # Local public HTTP API (`docrunr-api`)
│   ├── openapi.json               # Checked-in OpenAPI contract
│   └── src/docrunr_api/           # OpenAPI routes, SQLite projection, outbox, result consumers
│
├── worker/                        # RabbitMQ worker package (`docrunr_worker`)
│   ├── pyproject.toml
│   └── src/docrunr_worker/        # Consume jobs, call core, storage I/O, HTTP health/UI, job history
│
├── worker-llm/                    # Optional LLM worker package (`docrunr_worker_llm`)
│   ├── pyproject.toml
│   └── src/docrunr_worker_llm/    # Consume LLM jobs, call LiteLLM, store embedding artifacts
│
├── ui/                            # Vite + React front end (package name: docrunr-ui)
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── app/                   # Shell, layout, sections, routing glue
│       ├── features/              # Feature-oriented screens and flows
│       ├── components/            # Shared UI
│       ├── services/              # Worker / API client types and calls
│       ├── hooks/
│       ├── i18n/
│       ├── utils/
│       └── assets/                # Logos and other static assets
│
├── tests/
│   ├── core/                      # Unit tests for docrunr
│   ├── runtime/                   # Shared runtime contract tests
│   ├── api/                       # Public API and OpenAPI contract tests
│   ├── worker/                    # Unit tests for docrunr_worker
│   ├── worker_llm/                # Unit tests for docrunr_worker_llm
│   ├── integration/               # Opt-in tests (RabbitMQ, storage, upload E2E)
│   ├── downloads/                 # Runnable package to fetch sample fixtures
│   └── samples/                   # Test inputs (by format); some files fetched via downloads/
│
├── scripts/                       # dev.mjs, lint.mjs, release.sh, purge.sh
├── .github/workflows/             # ci.yml, release.yml
│
├── Dockerfile                     # Single image for CLI + worker
├── Dockerfile.llm                 # LLM worker image
├── Dockerfile.api                 # Local public API image
├── docker-compose.yml             # Includes base + local + LLM + API + Ollama
├── docker-compose.base.yml        # Worker + RabbitMQ core stack
├── docker-compose.local.yml       # Local bind mounts and dev-oriented defaults
├── docker-compose.api.yml         # Local public API gateway overlay
├── docker-compose.seaweedfs.yml   # SeaweedFS S3 storage overlay (API + workers)
├── docker-compose.llm.yml         # LiteLLM proxy + worker-llm overlay
├── docker-compose.ollama.yml      # Ollama in Docker (when not on host)
├── litellm.yaml                   # LiteLLM proxy model config
├── .env.example
├── README.md
├── SPEC.md
└── assets/                        # Optional repo-level branding (often empty; UI assets live under ui/src/assets/)
```

Python packages in one uv workspace (`core`, `runtime`, `api`, `worker`, `worker-llm`), plus the web UI. One repo. Responsibilities stay scoped to their package; internal file layout is an implementation detail.

---

## 18. Worker Architecture

The worker is a thin layer that turns DocRunr into a scalable document processing service for web applications.

**Purpose.** Web apps that need RAG-ready document processing should not embed heavy parsing logic. They upload a file, publish a job message, and get results back. The worker handles everything in between.

**Design.** The worker is intentionally minimal. It does three things:

1. Consume job messages from RabbitMQ
2. Call `docrunr.convert()` (the same Python library as the CLI)
3. Write extraction results to shared storage and publish a result message

It is not a framework. It has no plugin system. It does ship with a bundled operator UI for uploads, queue visibility, and artifact inspection.

**Scalability.** Horizontal scaling via multiple worker containers plus per-container concurrency. `WORKER_CONCURRENCY=1` keeps the inline single-job path. `WORKER_CONCURRENCY=N` allows up to `N` jobs at once inside one worker process by using child processes, and RabbitMQ `prefetch_count` is set to the same `N`. This applies to both the TXT extraction worker and `worker-llm` (each service reads its own `WORKER_CONCURRENCY`). Approximate total in-flight capacity per service is `replicas × WORKER_CONCURRENCY`, so you can scale with `docker compose up --scale worker=N` (or `worker-llm`) and tune per-worker concurrency independently.

**Reliability.** Manual acknowledgment — extraction messages are acked only after a result is successfully published. If a worker crashes mid-job, RabbitMQ redelivers the message to another worker. Per-job timeouts via `JOB_TIMEOUT_SECONDS` prevent stuck jobs.

**Integration.** RabbitMQ remains the main queue integration point, and the worker also exposes a minimal HTTP surface for health, stats, uploads, job history, and artifact access. Web apps can publish jobs directly to RabbitMQ, use the worker upload endpoint/UI, or call the local public API (`docrunr-api`, section 24).

---

## 19. Job Protocol

### Queues

| Queue               | Direction          | Purpose                                                                 |
| ------------------- | ------------------ | ----------------------------------------------------------------------- |
| `docrunr.jobs`      | Publisher → Worker | Job requests (web app, worker upload UI, or `docrunr-api`)              |
| `docrunr.results`   | Worker → Consumer  | Processing results                                                      |
| `docrunr.lifecycle` | Worker → API       | Optional `processing` transition when `RABBITMQ_LIFECYCLE_QUEUE` is set |
| `docrunr.dlq`       | Worker → Operator  | Dead-lettered messages after bounded retries                            |

All queues are durable. Messages use `delivery_mode=2` (persistent). The `docrunr.jobs` queue is a **priority queue**: declare it with `arguments: {"x-max-priority": 255}` and set AMQP `BasicProperties.priority` on published jobs to match the JSON payload (see below). `docrunr.results`, `docrunr.lifecycle`, and `docrunr.dlq` are standard queues without priority arguments.

When `docrunr-api` is deployed, it is the exclusive consumer of `docrunr.results` (and of `docrunr.llm.results` / `docrunr.lifecycle`). Direct RabbitMQ consumers of those result queues must not run alongside the API.

### Job Message

Published by the web app to `docrunr.jobs`:

```json
{
  "job_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "filename": "Q1 Financial Report.pdf",
  "source_path": "input/2026/03/15/14/a1b2c3d4-e5f6-7890-abcd-ef1234567890.pdf",
  "options": {
    "some_option": 500
  },
  "priority": 0
}
```

- `job_id` — UUID generated by the web app. Also the filename stem on storage.
- `filename` — original human-readable name. Metadata only. Never written to disk.
- `source_path` — relative path within shared storage to the uploaded file.
- `options` — optional JSON object for future or app-specific overrides. The example key is illustrative only; the worker does not define stable option keys here and may ignore entries until a key is explicitly documented.
- `priority` — optional integer `0..255` (default `0`). Must be a JSON integer (not a float or string). Invalid values make the payload malformed. The worker maps this to AMQP message priority on the wire; the same value is echoed on result messages and in `/api/jobs` rows.

### Result Message

Published by the worker to `docrunr.results`:

```json
{
  "job_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "status": "ok",
  "filename": "Q1 Financial Report.pdf",
  "source_path": "input/2026/03/15/14/a1b2c3d4-e5f6-7890-abcd-ef1234567890.pdf",
  "markdown_path": "output/2026/03/15/14/a1b2c3d4-e5f6-7890-abcd-ef1234567890.md",
  "chunks_path": "output/2026/03/15/14/a1b2c3d4-e5f6-7890-abcd-ef1234567890.json",
  "total_tokens": 4830,
  "total_chars": 12345,
  "chunk_count": 12,
  "duration_seconds": 2.41,
  "error": null,
  "priority": 0
}
```

On failure, `status` is `"error"`, `markdown_path` and `chunks_path` are `null`, and `error` contains the failure message. `priority` repeats the value from the job request (or `0` when the job id was synthetic due to a malformed payload).

### Delivery Guarantees

At-least-once delivery.

- Extraction path: worker publishes to `docrunr.results`; extraction delivery is acked only after publish succeeds.
- If result publish fails, the extraction message is nacked with `requeue=true` and retried.

**Dead-letter queue.** Messages that fail on both the initial delivery and the automatic redelivery are published to `docrunr.dlq` (configurable via `RABBITMQ_DLQ_QUEUE`) with `delivery_mode=2`. The original message body is preserved verbatim; headers `x-docrunr-source-queue`, `x-docrunr-reason`, and `x-docrunr-failed-at` identify the origin and failure. Operators can inspect DLQ messages and re-publish them to the source queue for replay. If publishing to the DLQ itself fails, the message is nacked with `requeue=true` to avoid silent loss. Normal business failures that produce `status: "error"` results are not dead-lettered — they complete the request/reply cycle normally.

Consumers must be prepared for duplicate messages and duplicate processing. Handling is idempotent by design: same UUID produces the same extraction output paths.

**Worker UI aggregate stats.** Dashboard counters (`processed`, `failed`, average duration on `/stats` and `/api/overview`) are transition-aware: a replay after an earlier **successful** completion for the same `job_id` does not increment those totals again. After a terminal **error**, a later attempt that reaches a new terminal outcome can still update the counters—so genuine retries remain visible in aggregates.

**Malformed job messages.** Payloads that fail validation never appear on the result queue with a client-supplied `job_id`; the worker assigns a synthetic id that includes a per-delivery suffix so identical invalid bytes on separate deliveries show up as separate rows in `/api/jobs` history.

### Lifecycle Message

When `RABBITMQ_LIFECYCLE_QUEUE` is non-empty (Compose API overlay sets `docrunr.lifecycle`), the TXT worker publishes once as it accepts a job:

```json
{
  "job_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "state": "processing",
  "occurred_at": "2026-03-21T14:22:00+00:00"
}
```

Without an API gateway leave `RABBITMQ_LIFECYCLE_QUEUE` empty (worker default) so no orphan lifecycle queue is declared. Do not run `docrunr-api` alongside another consumer of `docrunr.results` / `docrunr.llm.results`.

---

## 20. LLM Worker (Optional)

`worker-llm` is an optional sibling service that adds LLM-powered post-processing (embeddings, future insights) without changing core extraction guarantees. It runs after extraction and consumes from its own queue set.

### How it works

1. A job published to `docrunr.jobs` includes an optional `llm_profile` field.
2. The extraction worker processes the file normally.
3. On success, if `llm_profile` is non-empty, the extraction worker publishes a follow-up message to `docrunr.llm.jobs`.
4. `worker-llm` reads the chunk JSON from shared storage, calls LiteLLM, writes an embedding artifact, and publishes the result to `docrunr.llm.results`.

When `llm_profile` is absent or empty, the extraction worker behaves exactly as before. No LLM calls, no follow-up messages.

### `llm_profile`

`llm_profile` is the exact LiteLLM `model_name` — no remapping is done inside `worker-llm`. Supported profiles are limited to what the LiteLLM proxy is configured to expose. Example: if LiteLLM exposes `model_name: embed-local`, the job payload sends `"llm_profile": "embed-local"`.

LiteLLM proxy config lives in `litellm.yaml` at the repo root.

### Queues

| Queue                 | Direction               | Purpose                |
| --------------------- | ----------------------- | ---------------------- |
| `docrunr.llm.jobs`    | Extraction → worker-llm | LLM job intake         |
| `docrunr.llm.results` | worker-llm → Consumer   | LLM job outcomes       |
| `docrunr.llm.dlq`     | worker-llm → Operator   | Dead-lettered failures |

All queues are durable with `delivery_mode=2`. Same retry and dead-letter semantics as the extraction worker.

### LLM Job Message

Published by the extraction worker to `docrunr.llm.jobs` on successful extraction when `llm_profile` is present:

```json
{
  "job_id": "new-uuid",
  "extract_job_id": "original-extraction-uuid",
  "filename": "report.pdf",
  "source_path": "input/2026/04/15/00/original-uuid.pdf",
  "chunks_path": "output/2026/04/15/00/original-uuid.json",
  "llm_profile": "embed-local",
  "priority": 0,
  "metadata": {}
}
```

### LLM Result Message

Published by `worker-llm` to `docrunr.llm.results`:

```json
{
  "job_id": "new-uuid",
  "extract_job_id": "original-extraction-uuid",
  "status": "ok",
  "filename": "report.pdf",
  "source_path": "input/…/….pdf",
  "chunks_path": "output/…/….json",
  "llm_profile": "embed-local",
  "provider": "ollama",
  "chunk_count": 12,
  "vector_count": 12,
  "duration_seconds": 3.41,
  "artifact_path": "output/…/….embeddings.json",
  "error": null
}
```

### Configuration

| Variable                    | Default               | Description                                                                                                                                             |
| --------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LITELLM_BASE_URL`          | `http://litellm:4000` | LiteLLM proxy base URL (`localhost` / `127.0.0.1` is rewritten to `litellm` when `RABBITMQ_HOST` is `rabbitmq`, so a host `.env` does not break Docker) |
| `LITELLM_API_KEY`           | _(empty)_             | API key for LiteLLM                                                                                                                                     |
| `LITELLM_TIMEOUT_SECONDS`   | `600`                 | Timeout per LiteLLM call (10 minutes)                                                                                                                   |
| `RABBITMQ_LLM_QUEUE`        | `docrunr.llm.jobs`    | Consume queue                                                                                                                                           |
| `RABBITMQ_LLM_RESULT_QUEUE` | `docrunr.llm.results` | Result queue                                                                                                                                            |
| `RABBITMQ_LLM_DLQ_QUEUE`    | `docrunr.llm.dlq`     | Dead-letter queue                                                                                                                                       |
| `HEALTH_PORT`               | `8080`                | HTTP listen port inside `worker-llm` (same as TXT; Compose keeps this at **8080** in Docker)                                                            |
| `LLM_HEALTH_PORT`           | `8081`                | Compose-only: **host** port mapped to container **8080** for `worker-llm` (`LLM_HEALTH_PORT:8080`)                                                      |

All RabbitMQ and storage variables from the extraction worker are also supported.

---

## 21. Shared Storage

The workers, local public API, and web app communicate files through shared storage. Two backends are supported:

| Backend | Use case                     | Configuration                                   |
| ------- | ---------------------------- | ----------------------------------------------- |
| `local` | Docker volumes, NFS mounts   | `STORAGE_TYPE=local`, `STORAGE_BASE_PATH=/data` |
| `s3`    | S3-compatible object storage | `STORAGE_TYPE=s3`, `S3_`\* env vars             |

### Path Convention

Files use **time-partitioned, UUID-named paths** to prevent collisions and keep filenames unrecognizable:

```
<base_path>/
├── input/
│   └── 2026/
│       └── 03/
│           └── 15/
│               └── 14/
│                   ├── a1b2c3d4-...-.pdf
│                   └── e5f6a7b8-...-.docx
└── output/
    └── 2026/
        └── 03/
            └── 15/
                └── 14/
                    ├── a1b2c3d4-...-.md
                    └── a1b2c3d4-...-.json
```

- **Publisher** (web app, worker upload UI, or `docrunr-api`) generates a UUID and stores the upload at `input/YYYY/MM/DD/HH/<uuid>.<ext>` (UTC).
- **Worker** writes output to `output/YYYY/MM/DD/HH/<uuid>.md` and `output/YYYY/MM/DD/HH/<uuid>.json`.
- **Original filenames** are never stored on disk. They exist only in message metadata.
- The `YYYY/MM/DD/HH/` prefix keeps directories from growing unbounded and simplifies cleanup/archival. Older objects may still use a shallower `YYYY/MM/...` layout; the worker accepts both.

---

## 22. Configuration

All worker settings are environment variables. No config files. No CLI flags.

| Variable                   | Default                 | Description                                                                                                                                           |
| -------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RABBITMQ_HOST`            | `rabbitmq`              | RabbitMQ hostname                                                                                                                                     |
| `RABBITMQ_PORT`            | `5672`                  | RabbitMQ port                                                                                                                                         |
| `RABBITMQ_USER`            | `guest`                 | RabbitMQ username                                                                                                                                     |
| `RABBITMQ_PASSWORD`        | `guest`                 | RabbitMQ password                                                                                                                                     |
| `RABBITMQ_QUEUE`           | `docrunr.jobs`          | Input job queue name                                                                                                                                  |
| `RABBITMQ_RESULT_QUEUE`    | `docrunr.results`       | Result queue name                                                                                                                                     |
| `RABBITMQ_DLQ_QUEUE`       | `docrunr.dlq`           | Dead-letter queue name for messages that fail after bounded retries                                                                                   |
| `RABBITMQ_LIFECYCLE_QUEUE` | _(empty)_               | Optional lifecycle queue; Compose API overlay sets `docrunr.lifecycle`                                                                                |
| `STORAGE_TYPE`             | `local`                 | Storage backend: `local` or `s3`                                                                                                                      |
| `STORAGE_BASE_PATH`        | `/data`                 | Base path for local storage                                                                                                                           |
| `S3_ENDPOINT`              | `http://seaweedfs:8333` | S3 endpoint URL (SeaweedFS, AWS S3, R2, MinIO, ...)                                                                                                   |
| `S3_ACCESS_KEY`            |                         | S3 access key                                                                                                                                         |
| `S3_SECRET_KEY`            |                         | S3 secret key                                                                                                                                         |
| `S3_BUCKET`                | `docrunr`               | S3 bucket name                                                                                                                                        |
| `S3_REGION`                | `us-east-1`             | S3 region (dummy value is fine for SeaweedFS)                                                                                                         |
| `JOB_TIMEOUT_SECONDS`      | `120`                   | Per-job processing timeout                                                                                                                            |
| `HEALTH_PORT`              | `8080`                  | TXT worker health/dashboard HTTP port                                                                                                                 |
| `LLM_HEALTH_PORT`          | `8081`                  | Host port for `worker-llm` when using `docker-compose.llm.yml` (maps to container port **8080**)                                                      |
| `SQLITE_BASE_PATH`         | `/db`                   | Base path for SQLite worker UI persistence; worker stores DB at `<base>/<hostname>/docrunr.sqlite`                                                    |
| `UI_PASSWORD`              | (empty)                 | If non-empty, enables optional HTTP session auth (bundled UI uses a password form + cookie) for `/api/jobs`, `/api/artifact`, and `POST /api/uploads` |

---

## 23. Health and Stats

The TXT extraction worker listens on `HEALTH_PORT` (default **8080** on the host in Compose). `worker-llm` uses the same **8080** listen port inside its container; Compose publishes it on `**LLM_HEALTH_PORT`** (default **8081\*\*) on the host so both workers can run together. Each process exposes liveness checks, the bundled dashboard (`ui_dist`), and the JSON APIs below. The LLM worker does not implement `POST /api/uploads` (embeddings jobs are published to RabbitMQ, not via browser upload).

When `UI_PASSWORD` is unset, behavior matches the open dashboard defaults: every HTTP route behaves as documented below. When `UI_PASSWORD` is set, the worker issues `HttpOnly` `SameSite=Lax` session cookies with an internal fixed TTL.

| Endpoint                | Content-Type                          | Purpose                                                                                                                                          |
| ----------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /`                 | `text/html`                           | Human-readable dashboard                                                                                                                         |
| `GET /health`           | `application/json`                    | Liveness check for Docker / load balancers                                                                                                       |
| `GET /stats`            | `application/json`                    | Processing counters for monitoring                                                                                                               |
| `GET /api/overview`     | `application/json`                    | Combined health/stats payload for UI                                                                                                             |
| `GET /api/auth/session` | `application/json`                    | `auth_enabled`, `authenticated` for the bundled UI                                                                                               |
| `POST /api/auth/login`  | `application/json`                    | JSON body `password`; sets session cookie on success                                                                                             |
| `POST /api/auth/logout` | `application/json`                    | Revokes server session and clears cookie                                                                                                         |
| `POST /api/uploads`     | `application/json`                    | Multipart upload (`files` / `file` fields); optional query `priority=0..255` sets job and AMQP priority (default `0`; invalid values → HTTP 400) |
| `GET /api/jobs`         | `application/json`                    | Persistent job list (`limit`, `status`, `search`); items include `priority`                                                                      |
| `GET /api/artifact`     | `text/markdown` or `application/json` | Open output artifact by path (`output/...` with `.md` or `.json` suffix)                                                                         |

### GET /api/jobs

Jobs are listed with `status` of `processing` while work is in flight, then `ok` or `error` when terminal. Filter with `status` (`ok`, `error`, `processing`, or omit for all).

Response items include lifecycle timestamps when present: `received_at` (worker accepted the message), `finished_at` (terminal outcome recorded; omitted while still `processing`), and `updated_at` (last row update). These fields sit alongside the same result-oriented shape as the queue result message (`job_id`, paths, `duration_seconds`, `error`, `priority`, etc.).

### GET /health

```json
{
  "status": "ok",
  "rabbitmq": "connected",
  "uptime_seconds": 3421
}
```

### GET /stats

```json
{
  "processed": 47,
  "failed": 2,
  "avg_duration_seconds": 3.1,
  "last_job_at": "2026-03-21T14:22:00Z"
}
```

Job history and aggregate UI stats are persisted in SQLite under
`<SQLITE_BASE_PATH>/<hostname>/docrunr.sqlite` (default base path: `/db`), so dashboard data
survives worker restarts.

The health server uses Python's stdlib `http.server`. No framework. No external dependency.

---

## 24. Local Public API

`docrunr-api` is an optional FastAPI gateway for application integrations. RabbitMQ remains the main integration point; omit this overlay when a platform API or other consumer owns `docrunr.results`. It is a separate HTTP surface from the worker UI routes in section 23. Process listen port **8080** (`API_PORT`; local `scripts/dev.mjs` sets **8082**). Compose publishes host **8082** via `DOCRUNR_API_PORT`. Swagger UI at `/`, machine-readable contract at `/openapi.json` and in-repo `api/openapi.json`. Application routes live under `/api/v1`.

### Endpoints

| Method | Path                          | Purpose                                                               |
| ------ | ----------------------------- | --------------------------------------------------------------------- |
| `POST` | `/api/v1/documents`           | Multipart upload (`file`); optional form `llm_profile`; returns `201` |
| `GET`  | `/api/v1/jobs`                | List jobs (`limit` 1..100 default 50, `offset`, `state`)              |
| `GET`  | `/api/v1/jobs/{jobId}`        | Job projection                                                        |
| `GET`  | `/api/v1/jobs/{jobId}/result` | Artifact download (`format`: `json`, `markdown`, or `embeddings`)     |
| `GET`  | `/api/v1/llm/profiles`        | LiteLLM profile names                                                 |
| `GET`  | `/health`                     | Liveness (`rabbitmq` ready flag; omitted from OpenAPI)                |

Public job states: `queued` → `processing` → `succeeded` / `failed`. Uploads currently publish AMQP `priority` `0` (RabbitMQ and the worker upload UI already accept `0..255`). Result endpoints return `409 JOB_NOT_READY` until the matching artifact path is projected.

### Contract

Success bodies use `{ "data": ... }`. Errors use `{ "error": { "code", "message", "status" } }`.

`POST /api/v1/documents` returns `{ "data": { "job_id", "state": "queued" } }`. Job list returns `{ "data": { "items", "has_more" } }`.

Job projection fields: `job_id`, `state`, `file_name`, `file_size`, `content_type`, `tokens_used`, `chars_used`, `chunk_count`, `created_at`, `started_at`, `completed_at`, `error_message`, `result.available`. When `llm_profile` was set, `llm_transform` is present with `profile`, `state` (`queued` / `succeeded` / `failed`), `provider`, `artifact_available`, `chunk_count`, `vector_count`, `error_message`, and `completed_at`.

`GET …/result?format=json` (default) returns the chunk JSON envelope. `format=markdown` returns raw Markdown (`text/markdown`). `format=embeddings` returns `{ "data": { "job_id", "result" } }` from the embeddings artifact.

`GET /health` returns `{ "status": "ok" or "degraded", "rabbitmq": <bool> }` with HTTP 503 when degraded.

| HTTP | `error.code`                                                        | When                                                     |
| ---- | ------------------------------------------------------------------- | -------------------------------------------------------- |
| 400  | `VALIDATION_ERROR`                                                  | Bad upload, unknown `llm_profile`, empty file            |
| 401  | `UNAUTHORIZED`                                                      | Missing or invalid Bearer token when `API_KEY` is set    |
| 404  | `NOT_FOUND`                                                         | Unknown `jobId`                                          |
| 409  | `JOB_NOT_READY`                                                     | Artifact not projected yet, or file missing from storage |
| 413  | `PAYLOAD_TOO_LARGE`                                                 | Upload exceeds `API_MAX_UPLOAD_BYTES`                    |
| 503  | `LITELLM_UNAVAILABLE` / `STORAGE_UNAVAILABLE` / `QUEUE_UNAVAILABLE` | Profile lookup, storage, or outbox publish failed        |

### Flow

1. Validate upload (and optional `llm_profile` against LiteLLM).
2. Write the file to shared storage (`input/…`).
3. Insert the job and a transactional outbox row in SQLite (`queued`).
4. Publish to `docrunr.jobs`; HTTP waits until the outbox marks published.
5. TXT worker emits `docrunr.lifecycle` (`processing`), then `docrunr.results`.
6. When `llm_profile` is set, the TXT worker publishes `docrunr.llm.jobs`; LLM results arrive on `docrunr.llm.results`.
7. Clients poll `GET /api/v1/jobs/{jobId}` and download via `…/result`.

The API is the exclusive consumer of `docrunr.results`, `docrunr.llm.results`, and `docrunr.lifecycle`. Projection and outbox live in `/db/docrunr-api.sqlite`; updates are idempotent. No workspace, billing, role, or quota concepts. `API_KEY` enables a single static Bearer token; without it Compose binds only `127.0.0.1`. One SQLite-backed replica; horizontal scale needs a shared database.

### Configuration

| Variable                           | Default                  | Description                                                        |
| ---------------------------------- | ------------------------ | ------------------------------------------------------------------ |
| `API_HOST`                         | `127.0.0.1`              | Bind address (`0.0.0.0` in Compose)                                |
| `API_PORT`                         | `8080`                   | Container listen port                                              |
| `DOCRUNR_API_PORT`                 | `8082`                   | Compose host port                                                  |
| `API_KEY`                          | _(empty)_                | Optional Bearer token                                              |
| `API_ALLOW_UNAUTHENTICATED_PUBLIC` | `false`                  | Required for public bind without `API_KEY` (Compose sets `true`)   |
| `API_DB_PATH`                      | `/db/docrunr-api.sqlite` | Job projection + outbox                                            |
| `API_MAX_UPLOAD_BYTES`             | `104857600`              | Upload size limit                                                  |
| `RABBITMQ_LIFECYCLE_QUEUE`         | `docrunr.lifecycle`      | Lifecycle consume queue (API default)                              |
| `LITELLM_BASE_URL`                 | _(empty)_                | Profiles lookup; Compose sets `http://litellm:4000`                |
| `LITELLM_API_KEY`                  | _(empty)_                | Forwarded to LiteLLM when listing profiles                         |
| `LITELLM_TIMEOUT_SECONDS`          | `10`                     | Timeout for LiteLLM profile lookup (API only; worker-llm uses 600) |
| `LITELLM_PROFILES_CACHE_SECONDS`   | `30`                     | Profile list cache TTL                                             |

RabbitMQ and storage variables match the workers (section 22).

---

## 25. Future Considerations

These may be added later. They must not increase CLI complexity.

- Improved table reconstruction
- Image caption extraction
- Metadata extraction (author, date, title)
- Custom parser plugins
- Streaming / large file support
- Upload UI controls for job priority (worker upload and RabbitMQ already support `priority`; public `docrunr-api` currently publishes `0`)
- Result TTL and automatic cleanup

---

## 26. Success Criteria

DocRunr succeeds when:

A developer runs `docrunr file.pdf` and gets clean, usable Markdown and chunks — without reading docs, without configuring anything, without debugging extraction failures.

A web app developer runs `docker compose up`, publishes a job to RabbitMQ (or uploads via the local public API), and gets processed results back — without writing document parsing code, without managing extraction dependencies, without building a custom worker.

The tool should eliminate the need for custom document ingestion scripts in RAG pipelines.

That moment of "this just works" is the entire product.
