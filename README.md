# Gatherly

Gatherly is a full-stack event discovery and booking platform built as an npm
workspaces monorepo. The Next.js app lives in `apps/web`, the Express API in
`apps/server`, and shared environment schemas live in `packages/shared`.

## Local development

Requirements: Node.js 20.9 or newer and npm.

1. Install dependencies from the repository root:

   ```powershell
   npm install
   ```

2. Create the local environment files:

   ```powershell
   Copy-Item apps\server\.env.example apps\server\.env
   Copy-Item apps\web\.env.example apps\web\.env.local
   ```

3. Replace the placeholder `DATABASE_URL` in `apps\server\.env` with a valid
   PostgreSQL connection URL. To run the migration scripts in a fresh/empty db:

   ```powershell
   cd apps\server
   npx prisma migrate dev
   ```

4. Start the frontend and API together:

   ```powershell
   npm run dev
   ```

The web app is available at http://localhost:3000 and the API health endpoint
at http://localhost:4000/health. Set `WEB_ORIGIN` and `NEXT_PUBLIC_API_URL` if
you use different local origins.

### Administrator setup

Set the following values in `apps\server\.env` before seeding or starting an
administrator session:

- `JWT_SECRET`: a long, random secret of at least 32 characters.
- `ADMIN_SEED_NAME`: the seeded administrator's name.
- `ADMIN_SEED_EMAIL`: the seeded administrator's email address.
- `ADMIN_SEED_PASSWORD`: a unique password of 16 to 256 characters.

Apply database migrations and seed the administrator and public sample data:

```powershell
npm run db:migrate --workspace=@gatherly/server
npm run db:seed --workspace=@gatherly/server
```

The administrator can then sign in at `http://localhost:3000/admin/login`.
The protected dashboard is at `http://localhost:3000/admin`.

Authentication is implemented with bcrypt password hashes and JWTs stored in
the HTTP-only `gatherly_admin` cookie. The API exposes:

- `POST /api/admin/login`
- `POST /api/admin/logout`
- `GET /api/admin/me`
- `POST /api/admin/change-password`

The protected dashboard also manages categories and organisers through
`/api/admin/categories` and `/api/admin/organisers` (list, create, update and
delete). In these forms, enter a human-readable **Name used in the public URL**;
spaces and punctuation are converted to a URL-safe name automatically. For
example, `Arts & Culture` becomes `arts-culture`. Names without letters or
numbers are rejected, and duplicate public URL names must be changed. Organiser
profile URLs use `/organisers/<public-url-name>`; categories use the
`?category=<public-url-name>` discovery filter.

Password changes require the current password and invalidate older sessions
through the administrator's password version. Use HTTPS and set a strong,
deployment-specific `JWT_SECRET` in production.

To start just one workspace, run either
`npm run dev --workspace=@gatherly/web` or
`npm run dev --workspace=@gatherly/server` from the repository root.

## Workspace commands

- `npm run build` builds all workspaces.
- `npm test` runs the shared environment and API tests.
- `npm run typecheck` checks the TypeScript workspaces.
- `npm run lint --workspace=@gatherly/web` runs the web ESLint rules.
