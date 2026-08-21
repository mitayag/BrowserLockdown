# Privacy

Privacy by design is a core principle (project specification §2.4 and §19).

## Current status (Phase 0)

Phase 0 collects no personal data and stores no recordings. It provisions the
infrastructure (MariaDB, Redis, MinIO) and connectivity checks only.

## Commitments for later phases

- **Minimize collection** — only metadata necessary for integration and review.
- **Configurable retention** — recordings have a retention period with
  automatic deletion where configured (`RECORDING_RETENTION_DAYS`).
- **Access controls** — recordings are private, accessed via signed URLs, and
  every playback is audited.
- **Transparency** — students see applicable exam requirements and consent /
  acknowledgement steps as institution policy requires.
- **No emotion/inference** — detection does not infer intent, honesty, guilt,
  or personality (specification §14).

## Institutional review

Before any production deployment, the institution must complete review covering
privacy, consent/notice, academic integrity, data retention, student appeals,
and accessibility.
