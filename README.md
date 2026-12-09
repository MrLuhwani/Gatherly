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

To start just one workspace, run either
`npm run dev --workspace=@gatherly/web` or
`npm run dev --workspace=@gatherly/server` from the repository root.

## Workspace commands

- `npm run build` builds all workspaces.
- `npm test` runs the shared environment and API tests.
- `npm run typecheck` checks the TypeScript workspaces.
- `npm run lint --workspace=@gatherly/web` runs the web ESLint rules.
