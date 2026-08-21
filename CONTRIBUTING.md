# Contributing

## Development phases

This project is built **one phase at a time** per the authoritative
specification (`PROJECT_SPEC_SECURE_EXAM_PROCTORING.md`). Do not implement a
later phase until the current phase's acceptance criteria pass.

## Setup

```bash
cp .env.example .env
npm install
npm run build:packages
```

## Coding rules (summary)

- TypeScript strict mode; avoid `any` unless unavoidable and documented.
- Keep business logic out of UI components; use services/repositories.
- Validate all API input; reject unexpected fields.
- Use database migrations for schema changes.
- Never hard-code secrets; keep `.env.example` up to date.
- Add meaningful error handling and structured logging.
- Add tests with each feature; audit security-sensitive actions.
- Do not remove working functionality or silently change architecture.

## Testing

```bash
npm test            # API unit tests
npm run typecheck   # type-check API + worker (+ shared packages)
```

## Definition of done

A feature is complete when code builds, migrations apply, tests pass, error
cases are handled, RBAC is enforced, docs/env vars are updated, audit
requirements are met, and manual verification steps are documented.
