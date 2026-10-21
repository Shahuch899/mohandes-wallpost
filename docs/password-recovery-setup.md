# Password recovery setup (Cloudflare Pages + D1)

This feature must not be enabled on the live production site until the migration and email secrets are configured and tested.

## Required configuration
1. Apply `migrations/0003_password_reset_tokens.sql` to the existing D1 database `mohandes-wallpost-db` once. Do not rerun the initial schema and do not delete existing data.
2. Create a Resend account and verify a sending domain you control. For production, use a sender address on that verified domain.
3. In Cloudflare Pages > Settings > Variables and Secrets, add these for the production environment:
   - `RESEND_API_KEY`: API key from Resend.
   - `MAIL_FROM`: sender identity on the verified domain, e.g. `Mohandes Wallpost <no-reply@your-verified-domain>`.
4. Deploy only after the D1 migration and both secrets are configured, then test with the account owner's email. Never put the API key in source code.

The reset token expires after 30 minutes, is stored only as a SHA-256 hash, and can be used once. Successful password reset invalidates existing sessions. The request endpoint uses a generic response to avoid revealing whether an email has an account.

Resend may require a verified domain before sending to arbitrary recipients. Replace the example sender with a verified address you control.
