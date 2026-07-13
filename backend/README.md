# Job opportunities backend

Express API for storing application details in Microsoft SQL Server and uploaded documents on the backend filesystem.

## Setup

1. Run `sql/init.sql` in SQL Server Management Studio or with `sqlcmd`.
2. Copy `.env.example` to `.env` and set the MSSQL credentials.
3. Install dependencies with `npm install`.
4. Start the API with `npm run dev`.

The API listens on `http://localhost:4000` by default.

## Endpoints

- `GET /api/health` checks API and database connectivity.
- `POST /api/applications` accepts multipart form data with applicant fields and `cv`, `iqama`, and optional `licenses` files.

Uploaded documents are stored under `storage/applications/<applicant-id>/`. Only generated filenames are used on disk; original names and other metadata are kept in `dbo.ApplicantDocuments`. The storage folder is intentionally not exposed as a public static directory.
