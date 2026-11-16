# Fishwhere

An experiential productivity app with a lavender landing page adapted from the approved Figma design.

## Current working features

- Landing-only violet surface shading and refraction, with a WebGL renderer and a low-resolution Canvas fallback. The comfortably sized stationary fish, ribbon and archway are rendered as one cohesive image with shared soft lighting; no fish movement or turning animation is mounted. No outlined ripple artwork is drawn. Motion pauses when hidden and supports reduced-motion preferences and a manual pause control.

- Username and password sign-up and login, with case-insensitive unique usernames.
- Password show/hide controls on all password fields.
- Username-only password recovery using a random recovery key shown after sign-up. Resets rotate the recovery key and revoke existing sessions.
- Passwords salted and hashed server-side using PBKDF2-SHA256; recovery and session tokens stored as SHA-256 digests.
- HttpOnly, SameSite cookies; Secure on HTTPS; seven-day sessions.
- Server-side validation, authentication throttling, same-origin POST protection and task ownership checks.
- Account-specific tasks stored in D1, restored on return.

The current release covers landing, authentication and the initial task-entry destination. World selection, task-completion progress and fish escape animation are future stages.

## Development

Use the Sites project scripts for dependency installation, preview and build. Database migrations are in `drizzle/`; the DB binding is declared in `.openai/hosting.json`.

Run `node node_modules/typescript/bin/tsc --noEmit` for type checking.
Run `node tests/auth-integration.mjs` for offline authentication integration checks. These use the production route handlers with an in-memory SQLite D1 adapter, make no external requests, and do not create real user accounts. Worker runtime and hosted deployment are verified separately by build and browser checks.

## Assets

Landing artwork was generated for Fishwhere. Interface assets were exported from the Fishwhere Figma design. Plus Jakarta Sans is distributed under the SIL Open Font License; see `public/assets/FONT_LICENSE.txt`.
