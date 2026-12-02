# Contributing to TerraCase

Thank you for helping improve TerraCase. This guide describes repository conventions and suggested areas of responsibility; it does not assign individual roles or grant access to confidential ACC data.

## Development principles

Contributors are expected to:

1. Understand the relevant product requirements and read the related technical documentation before implementation.
2. Preserve the existing architecture and conventions; avoid rebuilding or duplicating existing functionality.
3. Use explicit TypeScript types, Pydantic schemas and established API contracts.
4. Respect role-based and record-level access controls. Frontend restrictions never replace backend authorization.
5. Keep internal complaint notes, evidence and personal data within authorized workflows.
6. Avoid hardcoded credentials, real personal data, production records and secrets.
7. Add focused tests for behavior changed and run the relevant checks.
8. Update documentation when behavior, contracts, dependencies or setup changes.
9. Report limitations and external dependencies honestly; do not describe queued work or a UI mock as an operational integration.
10. Avoid unrelated changes and unnecessary dependencies.

## Suggested functional ownership

These are collaboration areas, not claims about existing individual appointments. A contributor may work in more than one area; coordinate changes that cross boundaries.

### Frontend development

- Next.js App Router, workspaces and shared UI components.
- Accessible responsive layouts, forms and client-side validation.
- Integration with the shared API client and typed responses.
- Frontend tests, type checking, linting and build verification.

### Backend development

- FastAPI routes, request/response schemas and domain services.
- SQLAlchemy models, migrations and transaction handling.
- Authentication, authorization and record-level privacy.
- Pytest coverage, API contracts and OpenAPI security metadata.

### AI and document intelligence

- Provider adapters, document extraction and OCR.
- Classification, complaint assessment, evidence organization and human-reviewed summaries.
- Briefing generation and any future audio generation.
- Evaluation, data minimization, provenance and provider failure handling.

AI output must be distinguished from evidence and human decisions. Do not send sensitive records to an unapproved provider.

### Database and infrastructure

- PostgreSQL schema, migrations, backup and recovery.
- Redis and background job architecture, if implemented.
- Private file storage, deployment, monitoring and secure configuration.
- Docker and operational documentation.

### Integration and quality assurance

- API contract and cross-workspace integration tests.
- End-to-end lifecycle and regression testing.
- Authorization, privacy, failure-state and concurrency testing.
- Release checks and validation evidence.

## Git workflow

Use the protected `main` branch as the stable integration target. Create short-lived branches using `feature/`, `fix/`, `docs/`, `test/` or `chore/` prefixes.

```bash
git clone https://github.com/okech-michael/Terracase.git
cd Terracase
git switch main
git pull --ff-only origin main
git switch -c feature/complaint-document-management
```

After making and checking changes:

```bash
git status
git diff
npm test
npm run lint:web
npm run typecheck:web
npm run build:web
git add <files-you-intend-to-include>
git commit -m "feat: implement complaint document management"
git push -u origin feature/complaint-document-management
```

Run backend tests when the change affects the API or data layer. Do not stage unrelated or sensitive files with a blanket `git add .`.

Commit message prefixes:

- `feat:` new functionality
- `fix:` bug fix
- `docs:` documentation
- `refactor:` code restructuring without intended behavior change
- `test:` test changes
- `chore:` maintenance or configuration

Submit a pull request from your branch to `main`. Do not routinely push directly to `main`. The current GitHub ruleset requires PR-based updates and code-owner approval. Only the repository owner is configured as a bypass actor.

## Pull request checklist

Describe:

- What changed and why.
- Which workspaces, routes, services or API groups are affected.
- Any API contract or permission changes.
- Any database migration and its rollout/rollback considerations.
- Exact tests, lint, type-check and build commands run and their results.
- Known limitations, external dependencies and behavior not verified.
- Screenshots or recordings for meaningful UI changes, when useful.

Before requesting review, check that the diff contains no credentials, local database files, generated build output or unrelated changes. Ask for review from the responsible functional area and the code owner.

## Development restrictions

Do not:

- Change business logic in another domain without tracing its dependencies and coordinating with its owners.
- Change a database schema without a migration.
- Bypass authentication, authorization, ownership or assignment checks.
- expose internal complaint information through public views, notifications, logs or alternate endpoints.
- Introduce mock records into a production workflow or claim an unimplemented integration succeeded.
- Change an API contract without updating its consumers and documentation.
- Remove existing capabilities or make broad architectural changes without review.
- Commit secrets, real case documents or personal information.

## Reporting issues

Use repository issues for reproducible bugs, feature requests, API integration problems and documentation gaps. Include sanitized steps, expected/actual behavior, relevant route or module, and environment details. Never attach credentials, real complaints or personal data.

For suspected security vulnerabilities, access-control bypasses or data exposure, do **not** create a public issue. Report the concern privately to the repository owner using GitHub's private vulnerability reporting/contact channel. Share only the minimum sanitized evidence needed.
