# Company documents — TDD evidence

## User journeys

- As an administrator, I can upload a supported company file and keep it outside the public web root.
- As an administrator, I can list, download, preview/print, and temporarily share company documents.
- As an administrator, I can revoke a public share; expired and revoked links cease to work.
- As a non-administrator, I cannot use private company-document endpoints.

## RED / GREEN evidence

| Guarantee | Test | Evidence |
|---|---|---|
| Declared MIME, extension, and file signature must agree | `server/companyDocuments.test.ts` | RED: module missing; GREEN: passing |
| Unsupported or larger-than-10-MB files are rejected | `server/companyDocuments.test.ts` | Passing |
| Only a SHA-256 digest of a public share token is persisted | `server/companyDocuments.test.ts` | Passing |
| Expired and revoked shares are inactive | `server/companyDocuments.test.ts` | Passing |
| Production storage resolves only to an absolute persistent directory and fails closed otherwise | `server/companyDocuments.test.ts` | Passing |
| REST upload fields reject non-string or malformed values | `server/companyDocuments.test.ts` | Passing |
| List serialization never exposes a stored share-token hash | `server/companyDocuments.test.ts` | Passing |

Commands executed:

- `pnpm test -- server/companyDocuments.test.ts` — initial intentional failure because `server/companyDocuments.ts` did not exist.
- `pnpm test -- server/companyDocuments.test.ts` — 33 tests passing across 8 files after implementation and review hardening.
- `pnpm check` — passed.

The REST routes additionally enforce authenticated admin role checks before upload and private file access. Public access requires a 256-bit random token whose hash matches an unexpired, non-revoked database row.
