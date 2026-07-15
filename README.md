# Seder Group job opportunities application

A responsive, multilingual React application form built from the opportunity and applicant fields in the provided Excel workbooks.

## Run locally

```bash
npm install
npm run dev
```

Create a production bundle with `npm run build`. The generated files are written to `dist/`.

## Backend and MSSQL

The API is in `backend/`. Run `backend/sql/init.sql` in Microsoft SQL Server, copy `backend/.env.example` to `backend/.env`, and provide the database credentials. Then start both applications in separate terminals:

```bash
npm run dev
npm run backend:dev
```

## Languages

- English
- Arabic
- Filipino
- Urdu (including right-to-left layout)

Applications are sent to the backend as multipart form data. Applicant details and document metadata are stored in MSSQL, while uploaded files are stored privately under `backend/storage/applications/`.

The production frontend uses `https://api.sedertravel.sa` as its backend base URL, so
applications are submitted to `https://api.sedertravel.sa/api/applications`. On the API
server, CV, Iqama, and optional license/certificate files are saved under the configured
`UPLOAD_ROOT`; they are not exposed as public files.
