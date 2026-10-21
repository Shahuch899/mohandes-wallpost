# Password recovery setup (Cloudflare Pages + D1)

This feature must not be enabled on the live production site until the migration and email settings are configured and tested.

## Temporary no-domain test (only for the site owner)
1. Create a Resend account using the **same email address that owns the existing Mohandes Wallpost account**.
2. Create an API key in Resend and add it to Cloudflare Pages as the encrypted secret `RESEND_API_KEY`.
3. Leave `MAIL_FROM` unset for this temporary test. The code uses Resend's shared test sender `Mohandes Wallpost <onboarding@resend.dev>`.
4. Resend's shared test sender is restricted to the Resend account owner's email. It is not a production sender for other users.

## Production setup for multiple users
1. Buy or use a domain you control and verify it in Resend. This is required to send password recovery emails to arbitrary users.
2. In Cloudflare Pages > Settings > Variables and Secrets, add:
   - `RESEND_API_KEY`: encrypted API key from Resend.
   - `MAIL_FROM`: sender identity on the verified domain, e.g. `Mohandes Wallpost <no-reply@your-verified-domain>`.
3. Apply `migrations/0003_password_reset_tokens.sql` to the existing D1 database `mohandes-wallpost-db` once. Inspect the current schema first; do not rerun the initial schema and do not delete existing data.
4. Deploy only after configuration and test the recovery flow with the account owner's email. Never put the API key in source code.

The reset token expires after 30 minutes, is stored only as a SHA-256 hash, and can be used once. Successful password reset invalidates existing sessions. The request endpoint uses a generic response to avoid revealing whether an email has an account.
