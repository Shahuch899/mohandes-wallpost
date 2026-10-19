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
- `DELETE /api/projects?id=<project-id>`: delete the owned project and its associated private R2 objects/metadata.

The frontend upload/download flow is wired in the feature branch, but it remains staged until the D1 migration and private R2 binding are configured and the branch is approved for production.

## Frontend behavior

- Newly selected files are saved in browser IndexedDB first, then uploaded to R2 after the project record is saved.
- If cloud upload fails, the local copy is retained and the UI reports that cloud sync was not completed.
- When a signed-in user opens the project list, local attachments for projects already present in D1 are uploaded when possible. Their local metadata records the cloud file ID so later opens and deletes can use the cloud copy. The local IndexedDB copy is retained as a fallback.
- Existing local-only projects are first migrated to D1; their attachments can be migrated on a subsequent project-list load after the cloud project exists.
