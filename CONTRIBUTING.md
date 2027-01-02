# Contributing to DocRunr

Thanks for contributing.
This guide keeps contributions simple, consistent, and easy to review.

## Ground Rules

- Be respectful and constructive. See [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).
- Keep pull requests focused and small when possible.
- Prefer clarity over cleverness in code and docs.
- Add or update tests for behavioral changes.
- Agent guidance: [AGENTS.md](./AGENTS.md).

## Repository structure

- **`core/`** — `docrunr` (CLI + library, PyPI).
- **`runtime/`** — internal shared storage and messaging library.
- **`api/`** — `docrunr-api` HTTP gateway and generated OpenAPI contract.
- **`worker/`** — `docrunr-worker` (RabbitMQ, storage, HTTP, Docker entrypoint).
- **`worker-llm/`** — optional embedding worker.
- **`ui/`** — React/Mantine app; `pnpm -C ui dev` proxies API routes to the worker on port 8080.
- **`tests/`** — `core`, `worker`, `integration` (needs services), `samples`.

## Local Setup

1. Install Python 3.11+, `uv`, and Node.js 20+ with `corepack` (`pnpm`).
2. Clone the repository.
3. Run:

```bash
make install
```

## Development Workflow

1. Create a branch from the active release line or agreed base branch.
2. Make changes with tests.
3. Run quality checks locally:

```bash
make lint
make test
```

4. Open a pull request to `release/*` unless maintainers ask otherwise.

## Pull Request Checklist

- Problem and solution are clearly explained.
- Lint, type checks, and tests pass locally.
- New behavior has tests.
- Documentation is updated when needed.
- No unrelated refactors mixed into the same PR.

## Commit Messages

Use a gitmoji shortcode followed by a capitalised English subject in the imperative, and an
optional short prose body explaining *why* (cause/context) and how you verified the change.

```text
:sparkles: Improve markdown chunk heading retention
:bug: Handle invalid job payloads in worker
:zap: Route DOCX and XLSX through Kreuzberg
:recycle: Extract shared converter helpers
:lipstick: Align sidebar toggle icon spacing
:boom: Drop legacy v0 upload route
:lock: Enforce bearer token validation on API routes
:memo: Clarify release flow
:white_check_mark: Cover OCR fallback for scanned PDFs
:construction_worker: Add SBOM generation to release workflow
:twisted_rightwards_arrows: Merge release fixes
```

No signatures, `Co-authored-by` trailers, or references to tools used. Stage by path; never
`git add -A` or `git add .`.

`make install` configures `.githooks/commit-msg` locally (`core.hooksPath = .githooks`).
Skip when needed with `git commit --no-verify` or `SKIP_COMMIT_CHECK=1`.

## CI and Release Model

- CI runs on pushes and pull requests targeting `main` or `release/**`.
- Release is tag-driven (`vX.Y.Z`) from `main`.
- Use `make release` (or the VS Code `release` task) on `main` to create/push tags.
- Publishing on release tags:
  - PyPI: `docrunr` (CLI/library)
  - Docker: TXT worker, LLM worker, and API images (multi-arch `amd64` + `arm64`)

### Release security

Only a release tag runs the [image checks](.github/workflows/supply-chain.yml).
Syft generates a CycloneDX SBOM for each of the six platform images. Trivy scans
the same digests. Download the `scan-<arch>-<image>` artifacts for the full reports.
A failed scan or a critical vulnerability with a published fix blocks the release.
Review high severity findings and unpatched critical findings in the job logs.

The [release workflow](.github/workflows/release.yml) uses GitHub OIDC and Cosign
to sign and verify each platform image, its SBOM attestation and the multi-arch
index. GitHub records build provenance for each index. Only after all three
indexes pass does the workflow publish the version and `latest` tags, publish
to PyPI and attach all six SBOMs to the GitHub release. The workflow creates
the release if it does not exist.

Before deploying, verify the expected tag's workflow identity against the exact
image digest you intend to run. For example, with `VERSION` and `DIGEST` set
to the release number without `v` and the full `sha256:…` index digest, run

```bash
cosign verify \
  --certificate-identity "https://github.com/docrunr/docrunr/.github/workflows/release.yml@refs/tags/v${VERSION}" \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  "ghcr.io/docrunr/docrunr@${DIGEST}"
```

For a platform digest, use the same identity and issuer with
`cosign verify-attestation --type cyclonedx` to check the signed SBOM.

## Reporting Bugs and Suggesting Features

When opening an issue, include:

- Expected behavior
- Actual behavior
- Reproduction steps
- Environment details (OS, Python version, command used)

For parser/extraction issues, attach a minimal sample file when possible.

## Security

Do not open public issues for sensitive vulnerabilities.
Use GitHub private security advisories for responsible disclosure.
