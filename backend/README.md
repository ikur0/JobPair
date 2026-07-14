# Job opportunities backend

Express API for storing application details in Microsoft SQL Server and uploaded documents on the backend filesystem.

## Setup

1. Run `sql/init.sql` in SQL Server Management Studio or with `sqlcmd`.
2. Copy `.env.example` to `.env` and set the MSSQL credentials.
3. Install dependencies with `npm install`.
4. Start the API with `npm run dev`.

To email applicants after a successful submission, set the SMTP variables in `.env` and
change `MAIL_ENABLED` to `true`. Port 587 normally uses `SMTP_SECURE=false`; port 465
normally uses `SMTP_SECURE=true`. A mail delivery failure is logged without failing an
application that has already been saved.

Set `WORKIOM_WEBHOOK_URL` to a Workiom incoming-webhook URL to send each saved
application to a Workiom automation. The payload contains flat application properties
that can be mapped directly after testing the trigger in Workiom. Webhook failures are
logged without failing an application that has already been saved.

Workiom receives signed `cvUrl`, `iqamaUrl`, and zero-based `licensesUrl0`,
`licensesUrl1`, `licensesUrl2`, etc. properties. Configure
`PUBLIC_API_URL` and a private, randomly generated `DOCUMENT_URL_SECRET`. These bearer
URLs allow Workiom to download a specific document without exposing the upload folder
as a public static directory. Rotating the secret invalidates previously generated URLs.
PDF and image links are served inline so they open in the browser instead of forcing a
download. Browsers may still download Word documents when no built-in viewer is available.

The API listens on `http://localhost:4000` by default.

When the API is deployed behind one reverse proxy, set `TRUST_PROXY=1` so Express and
the application rate limiter use the client address supplied by that trusted proxy. Keep
it `false` when the Node process is directly exposed without a proxy.

## Endpoints

- `GET /api/health` checks API and database connectivity.
- `POST /api/applications` accepts multipart form data with applicant fields and `cv`, `iqama`, and optional `licenses` files.

CV uploads accept PDF, Word, JPEG, PNG, WebP, HEIC, and HEIF files so applicants can
submit a document or a photo from a mobile device.

Uploaded documents are stored under `storage/applications/<applicant-id>/`. Only generated filenames are used on disk; original names and other metadata are kept in `dbo.ApplicantDocuments`. The storage folder is intentionally not exposed as a public static directory.
