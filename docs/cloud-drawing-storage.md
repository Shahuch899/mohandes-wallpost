# Cloud drawing storage setup (staged)

This feature is intentionally not active until the Cloudflare resources below are configured. It does not change the live site by itself.

## Required one-time Cloudflare setup

1. Create an R2 bucket named `mohandes-wallpost-files` (or another private bucket name).
2. In Cloudflare Pages, open the project settings and add an R2 binding named `FILES` pointing to that bucket for both production and preview environments.
3. Apply `migrations/0002_project_files.sql` to the existing D1 database `mohandes-wallpost-db`.
4. Deploy the branch/PR only after the binding and migration are ready.

Do not make the bucket public. Files are delivered only through the authenticated API.

## Endpoint behavior

- `GET /api/files?projectId=<project-id>`: list cloud file metadata for a project the signed-in user owns.
- `GET /api/files?id=<file-id>`: stream a private file after checking ownership.
- `POST /api/files`: multipart fields `projectId` and `file`; maximum 15 MiB, 10 cloud files per project, PDF/JPEG/PNG/WebP signatures checked.
- `DELETE /api/files?id=<file-id>`: delete a file owned by the signed-in user.

The frontend still uses browser IndexedDB for local attachments until the upload/download UI is wired and tested. Existing files are not automatically uploaded by this backend-only step.
