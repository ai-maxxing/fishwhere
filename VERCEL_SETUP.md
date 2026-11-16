# Fishwhere Vercel migration (test-data-only)

This is a separate copy of version 51. The original ChatGPT Sites app and D1 database are untouched.

## Before deployment
1. Create a **private** GitHub repository and upload this project (never upload `.env.local`).
2. Create a fresh Neon Postgres database. Open its SQL Editor and execute `db/postgres-schema.sql`.
3. Create a Vercel project by importing that GitHub repository. Framework: Next.js.
4. Set `DATABASE_URL` in Vercel Environment Variables to the Neon connection string. Keep the value private.
5. Deploy a protected preview first. Ensure your preview has deployment protection and a separate test database before using it.
6. Test signup, logout, login, recovery, task add/edit/delete/archive/reorder, world selection, completion and persistence.
7. Verify all five worlds on desktop and mobile. Only then consider production.

## Notes
- This port uses the Node.js runtime and `pg` PostgreSQL driver. The five world components are unchanged.
- Existing ChatGPT Sites accounts/tasks are **not** migrated.
- This is a source-code port, not a guarantee that production deployment or security tests pass.
- A GitHub upload and Vercel deploy are not performed by this ZIP.
