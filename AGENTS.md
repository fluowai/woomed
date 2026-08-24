# AGENTS.md - Consultio Med

## Commands
- **lint**: `npm run lint` (TypeScript check)
- **typecheck**: `npm run lint`
- **test**: `npm run test` (vitest run)
- **test:watch**: `npm run test:watch`
- **build**: `npm run build`
- **dev**: `npm run dev`
- **db:migrate**: `npm run db:migrate`

## Code Style
- TypeScript strict mode enabled
- No semicolons, single quotes, trailing commas
- Use existing patterns: hooks in `src/hooks/`, routes in `server/routes/`, modules in `server/modules/`
- All new endpoints must be in `server/routes/` with validation via Zod
- All new React components must use function components with TypeScript props
- Import order: React → external libs → internal modules → components → hooks → types

## Testing
- Unit tests: `tests/*.test.ts`
- Use vitest with `describe/it` blocks
- Mock external services (Supabase, WhatsApp)
- Tests must pass before commit

## Security
- No secrets in code; use `server/secrets.ts` and env vars
- All API routes must have auth middleware except public routes
- Rate limiting: 100 req/min per IP, 1000 req/min per tenant
- Validate all user input with Zod schemas in `server/schemas.ts`
- Use HTTPS in production

## Database
- Supabase PostgreSQL
- Migrations: `scripts/apply-migrations.mjs`
- Always add RLS policies for tenant isolation
- Index foreign keys and frequently queried fields

## Deployment
- Docker compose for local dev (postgres, redis, whatsmeow)
- GitHub Actions: `.github/workflows/ci.yml` (lint, test, build)
- Portainer stack in `deploy/` for production
