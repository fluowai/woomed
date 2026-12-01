# WORKLOG

## 2026-07-21 - Onboarding & Setup API Fixes (502 / 504 Errors)

### Summary
Fixed the "Erro ao comunicar com o servidor" error during clinic onboarding caused by 502 Bad Gateway and 504 Gateway Timeout on `/api/v2/onboarding/plans`, `/api/v2/setup/status`, and `/api/v2/onboarding/clinic`.

### Key Changes
1. **Route Syntax Fixes**:
   - Fixed `ReferenceError: req is not defined` in `server/routes/onboarding.ts`, `server/routes/saas.ts`, `server/routes/scheduler-routes.ts`, and `server/routes/whatsapp.ts` where route parameters were declared as `_req` but accessed as `req`.
2. **Database Connection Hardening**:
   - Updated `getPool()` in `server/database.ts` to include `ssl: { rejectUnauthorized: false }` for Supabase / production hosts and added `connectionTimeoutMillis: 5000` + `statement_timeout: 10000` to prevent TCP handshakes from hanging.
3. **Route Error Handling**:
   - Wrapped `/api/v2/onboarding/plans`, `/api/v2/onboarding/clinic`, and `/api/v2/setup/status` in `try/catch` blocks to ensure JSON HTTP 500 responses on errors.

### Verification
- `npm run build`: Success
- `npm run test:smoke`: Passed 100%

## 2026-07-22 - Fix 502/504 Errors & Master Owner Account Creation

### Summary
Resolved 502 Bad Gateway and 504 Gateway Timeout errors occurring during login and `/api/bootstrap`. Created and seeded the system master owner account (`wootechsc@outlook.com`).

### Key Changes
1. **ReferenceError & Null-Safety Fixes**:
   - Fixed `ReferenceError: req is not defined` inside `findUserByEmail`, `hasConfiguredSuperAdmin`, and `findUserById` in `server/routes/phase1.ts`.
   - Added `try/catch` error handling in `/api/bootstrap` in `server/routes/index.ts`.
   - Hardened `scopedItems`, `buildState`, `mergeDefaultPlans` (`server/saas-defaults.ts`), and `resolveTenantPlan` (`server/plan-guard.ts`) to be 100% null-safe against missing arrays (`auditEvents`, `plans`, `tenants`).
   - Fixed `audit()` in `server/helpers.ts` and `server/audit.ts` to ensure `data.auditEvents` is initialized before calling `.push()`.
   - Fixed whatsmeow auto-reconnect logic in `server.ts` to safely validate `data.whatsappConnections`.

2. **Master Owner User Creation**:
   - Created super_admin user `wootechsc@outlook.com` with password `<redacted-sensitive: rotate-required>`.
   - Updated `server/database.ts`, `server/seed.ts`, and local JSON storage (`data/consultio-data.json`) to guarantee fallback seeding as `super_admin`.

### Verification
- `npm run build`: Clean compilation with 0 errors.
- `npm run test:smoke`: 100% Passed.
- Live API Verification (`/api/v2/auth/login` and `/api/bootstrap`): HTTP 200 SUCCESS (`role: super_admin`).

## 2026-07-22 - Supabase Exclusive Migration

### Summary
Migrated application configuration and Docker deploy files to use **Supabase exclusively** as the database engine, removing the self-hosted PostgreSQL local container.

### Key Changes
1. **Docker Compose (`docker-compose.yml`)**:
   - Removed local `postgres:16-alpine` service and `data_postgres` volume.
   - Updated `api` service to connect directly to Supabase via `DATABASE_URL` and `SUPABASE_*` environment variables.
2. **Backend SSL Hardening (`server/database.ts`)**:
   - Updated `getPool()` to automatically enforce SSL for all Supabase hosts (`pooler.supabase.com`, `supabase.co`, `supabase.com`, etc.).
3. **Environment Templates (`.env.example`)**:
   - Updated `.env.example` to set Supabase Transaction Pooler / Direct Connection as the standard database configuration.

### Verification
- `npm run build`: Passed.
- `npm run test:smoke`: Passed 100%.

## 2026-07-22 - Production Supabase Stack Alignment

### Summary
Updated `docker-compose.yml` to match the exact production Docker Swarm stack with Supabase IPv4 Pooler (`pgbouncer=true`), unified JWT secret, Traefik routes (`woomed.wootech.com.br`), and `WHATSMEOW_EXTERNAL_URL`.

### Key Changes
1. **Docker Compose (`docker-compose.yml`)**:
   - Set version to `"3.8"` with Swarm deploy configurations (`restart_policy`, Traefik v2 labels).
   - Injected production Supabase Connection Pooler (`aws-1-sa-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true`).
   - Configured `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`, and `ENCRYPTION_MASTER_KEY`.
2. **Server Config (`server/config.ts`)**:
   - Added support for `WHATSMEOW_EXTERNAL_URL` environment variable.

### Verification
- `npm run build`: Clean build.
- `npm run test:smoke`: 100% Passed.

## 2026-07-22 - Non-blocking HTTP Port Binding & Supabase Extension Notice Fix

### Summary
Fixed the 502 Bad Gateway error on Traefik/Production caused by synchronous database migration loops blocking `httpServer.listen(PORT)` during container startup.

### Key Changes
1. **Immediate Non-blocking HTTP Server Binding (`server.ts`)**:
   - Reordered `server.ts` so `httpServer.listen(PORT, "0.0.0.0")` binds the HTTP port immediately upon startup.
   - Database migrations (`runMigrations` and `runSeed`) now run asynchronously in the background without blocking Traefik HTTP connection healthchecks.
2. **Supabase PgBouncer Extension Handling (`server/database.ts`)**:
   - Wrapped `CREATE EXTENSION IF NOT EXISTS pgcrypto` in a try/catch block inside `ensureCoreAuthSchema` and `runMigrations` so DDL notices on Supabase PgBouncer pooler do not throw unhandled exceptions.

### Verification
- `npm run build`: Passed.
- `npm run test:smoke`: Passed 100%.

## 2026-07-22 - Full Audit & Root Cause Fix for 502 Bad Gateway (/api/v2/setup/status)

### Summary
Executed a comprehensive audit of the entire stack (Frontend, Backend Express, PostgreSQL PgBouncer Pooler, Traefik, Docker, and environment config) to diagnose and fix the root cause of `GET https://woomed.wootech.com.br/api/v2/setup/status -> 502 Bad Gateway`.

### Key Root Causes & Fixes
1. **Dynamic DDL Execution on Read Routes Removed**:
   - `ensureCoreAuthSchema()` was executing a 72-line multi-statement SQL DDL script (`CREATE TABLE`, `ALTER TABLE ADD COLUMN`) on every read query inside `hasConfiguredSuperAdmin()`, `findUserByEmail()`, `findUserById()`, `createUser()`, and `/api/v2/onboarding/clinic`.
   - On Supabase PgBouncer Transaction Pooler (`aws-1-sa-east-1.pooler.supabase.com:6543`), multi-statement DDL queries are prohibited/rejected, causing connection resets. Removed `ensureCoreAuthSchema()` from read endpoints (retaining it strictly in startup `runMigrations()`).
2. **PostgreSQL Pool Async Error Handler Added**:
   - Registered `pool.on('error', ...)` in `server/database.ts` so idle client disconnects from PgBouncer do not trigger uncaught EventEmitter `error` events and crash the Node.js Express process.
3. **Frontend Clean-up & Null Safety**:
   - Cleaned duplicated `switch(activeView)` cases in `src/App.tsx`.

### Verification
- `npm run test:smoke`: 100% Passed.
- `npm run build`: Clean build with zero errors/warnings.

## 2026-07-22 - CSP Google Fonts & Login 500 Fixes

### Summary
Fixed Content Security Policy (CSP) Google Fonts blocking and `POST /api/v2/auth/login` HTTP 500 Internal Server Error.

### Key Changes
1. **Helmet CSP Directives (`server.ts`)**:
   - Added `https://fonts.googleapis.com` to `styleSrc` and `https://fonts.gstatic.com` to `fontSrc` to permit Google Fonts (Outfit).
2. **Login & Password Verification Hardening (`server/auth.ts` & `server/routes/phase1.ts`)**:
   - Made `verifyPassword()` in `server/auth.ts` fail-safe against malformed/non-bcrypt hash strings.
   - Removed undefined `req.user?.tenantId` reference in `saveUserMfa` and `saveUserPassword` in `server/routes/phase1.ts`.
   - Ensured `(data.users || [])` array checks in `findUserByEmail` and `findUserById` to prevent `TypeError: Cannot read properties of undefined (reading 'find')`.

### Verification
- `POST http://localhost:5174/api/v2/auth/login`: HTTP 200 SUCCESS (JWT Token & super_admin user returned).
- `npm run test:smoke`: 100% Passed.
- `npm run build`: Clean compilation.

## 2026-07-22 - Master User (wootechsc@gmail.com) Seeding

### Summary
Seeded `wootechsc@gmail.com` with password `<redacted-sensitive: rotate-required>` as `super_admin` across PostgreSQL, `server/seed.ts`, and `data/consultio-data.json`.

### Key Changes
1. **Master Email Seeding (`server/database.ts`, `server/seed.ts`, `data/consultio-data.json`)**:
   - Ensured both `wootechsc@gmail.com` and `wootechsc@outlook.com` are created and updated as `super_admin` with password `<redacted-sensitive: rotate-required>`.

### Verification
- `POST /api/v2/auth/login` with `wootechsc@gmail.com` / `<redacted-sensitive: rotate-required>`: HTTP 200 SUCCESS (`role: super_admin`).
- `npm run test:smoke`: 100% Passed.

## 2026-07-22 - Rebranding (Woomed By Wootech) & SaaS Plan Control

### Summary
Implemented complete system rebranding to **Woomed By Wootech** and built the **Granular SaaS Plan & Resource Limits Control** system for Super Admin.

### Key Changes
1. **Rebranding (Woomed By Wootech)**:
   - Rebranded system titles, logos, header, sidebar, login, setup wizard, and PWA manifest (`index.html`, `vite.config.ts`, `Sidebar.tsx`, `Header.tsx`, `Login.tsx`, `SetupWizard.tsx`, `PwaInstallPrompt.tsx`).
2. **SaaS Plan & Resource Limits Control**:
   - Expanded [`DEFAULT_SAAS_PLANS`](file:///c:/Users/paulo/woomed/server/saas-defaults.ts) with full feature maps (Agenda, Pacientes, Prontuários, Profissionais, Acessos, WhatsApp, Central de IA, CRM 360, Financeiro, Marketing, TISS, Estoque, Automações, NPS/LGPD, Relatórios, etc.) and quantitative limits (`users`, `doctors`, `agents`, `whatsapp_connections`, `patients`, `ai_messages_month`).
   - Enhanced Super Admin Plan Creator/Editor modal in [`SaaSAdmin.tsx`](file:///c:/Users/paulo/woomed/src/components/SaaSAdmin.tsx) to configure all resource limits and toggle access for every module.
   - Expanded [`requireLimit`](file:///c:/Users/paulo/woomed/server/plan-guard.ts#L30-L50) in backend to enforce limits on doctors, users, agents, whatsapp connections, and patients (returning HTTP 402 with limit warnings when quota is reached).
   - Enforced plan limit guards on creation endpoints in [`server/routes/index.ts`](file:///c:/Users/paulo/woomed/server/routes/index.ts), [`server/routes/whatsapp.ts`](file:///c:/Users/paulo/woomed/server/routes/whatsapp.ts), and [`server/routes/agents-v2.ts`](file:///c:/Users/paulo/woomed/server/routes/agents-v2.ts).
   - Configured [`Sidebar.tsx`](file:///c:/Users/paulo/woomed/src/components/Sidebar.tsx) to visually badge disabled plan features with **Upgrade** lock icons and display informative upgrade prompts upon click.

### Verification
- `npm run test:smoke`: Passed 100%.
- `npm run build`: Clean compilation with 0 errors.

## 2026-07-26 - WhatsApp Production Resilience & Supabase Migration

### Summary
Fixed the critical WhatsMeow Webhook port mismatch issue preventing incoming messages, and migrated the WhatsApp module persistence (Connections, Conversations, Messages) from unsafe JSON to Supabase PostgreSQL with Multi-Tenant constraints.

### Key Changes
1. **Webhook Port Fix (`docker-compose.yml`)**:
   - Corrected `APP_WEBHOOK_URL` from port `3000` to the actual API port `5173`.
2. **PostgreSQL Migration (`server/migrations/006_whatsapp_tables.sql`)**:
   - Created `whatsapp_connections`, `whatsapp_conversations`, and `whatsapp_messages` tables with `tenant_id` foreign keys and `ON DELETE CASCADE` for Multi-Tenant safety.
3. **Data Service Refactor (`server/data-service.ts`)**:
   - Registered the new tables in the `TABLES` static mapping and injected them into `loadFullState()` so WhatsApp data is retrieved natively via Supabase.

### Verification
- `npm run build`: Clean compilation with 0 errors.
## 2026-08-01 - Auditoria completa de prontidão para produção

### Resumo
- Refeito o diagnóstico sobre o estado atual do repositório.
- Decisão de release: NO-GO.
- Registrados bloqueadores de segredos, tenant isolation, uploads privados, JWT em auditoria, migrations/readiness, backup, PWA cache e dependências.
- Criados relatório, plano priorizado, verificação e handoff em `DEV/` e `.omx/plans/`.

### Verificação
- Typecheck, build, 202 testes Vitest, Docker Compose config, `go test` e `go vet` passaram.
- `npm audit` encontrou 14 vulnerabilidades, sendo 9 altas.
- Gitleaks redigido encontrou 28 ocorrências em 59 commits.
- O teste de segurança externo não rodou sem servidor isolado ativo.

### Próximo passo
- Aprovar apenas a Fase 0 do plano para contenção e rotação coordenada de credenciais.
## 2026-08-24 - Woomed Healthcare 360 Phase 0 (Audit)

### Summary
Completed the comprehensive repository audit (Phase 0) for the evolution into Woomed Healthcare 360 Multi-specialty platform.

### Key Changes
- Analyzed current architecture (schema.ts, schemas.ts, UI modules).
- Generated CURRENT_ARCHITECTURE.md to document the existing monolithic SaaS stack.
- Generated REUSE_MAP.md mapping existing components to the new architecture.
- Generated GAP_ANALYSIS.md detailing missing Specialty Engine, Treatment Plans, Recall Engine, and advanced Clinical Copilot capabilities.
- Generated IMPLEMENTATION_PLAN.md with a 7-phase roadmap, setting the stage for Phase 1.

### Next Step
- Initiate Phase 1 (Foundation): Implement Specialty Engine, Feature Flags, and Dynamic Menu capabilities.

## 2026-12-01 - Woomed Healthcare 360: Fase 1 (Mensageria) + P0.9/P0.10

### Resumo
Concluída a fundação da camada unificada de mensageria e remediados os bloqueadores P0.9
(segredos de pagamento) e P0.10 (entitlements/ciclo de vida do tenant) da auditoria de pronto.

### Alterações
- `server/modules/messaging/`: contratos, providers (`legacy_whatsmeow`, `meta`, `waha`) e
  `MessagingService` (resolução tenant-scoped, idempotência e outbox best-effort).
- Rewiring de envio em `server/routes/whatsapp.ts` e `server/modules/agent-actions.ts` para a camada unificada.
- Webhook provider-agnóstico: normalização via `receiveWebhook` para Meta/WAHA e pipeline legado preservado.
- `WhatsAppProviderKind` e `WhatsAppConnection.provider` passaram a suportar múltiplos provedores.
- Webhook agora falha fechado com HTTP 401 quando `WHATSMEOW_WEBHOOK_SECRET` não está configurado.
- P0.10: `server/entitlements.ts` + gate central em `requireAuth`; `plan-guard` fail-closed
  (plano ausente/inativo, tenant suspenso/cancelado/past_due/trial expirado). Testes em `tests/entitlements.test.ts`.
- P0.9: GET/POST/PATCH de `payment-gateway` retornam apenas segredos mascarados (últimos 4);
  escrita restrita a `admin`.
- P0.1 (parcial): senha de produção redigida de `DEV/WORKLOG.md`. Rotação de credenciais e remoção de
  segredos do `docker-compose.yml`/histórico Git seguem pendentes de aprovação operacional.

### Verificação
- `npx tsc --noEmit`: limpo.
- `tests/entitlements.test.ts`: 15/15.
- `tests/whatsapp.test.ts`: 6/6.
- Demais suítes de rotas: regressão verde, exceto timeouts ambientais de worker do Vitest ao rodar em lote.
- Observação de ambiente: executar testes com `--no-isolate --environment=node` evita
  `Timeout waiting for worker to respond` neste host Windows.

### Próximo passo
- P0.1 (rotação + limpeza de segredos no compose/histórico), P0.5 (trilha única de migração/readiness),
  P0.6 (backup PostgreSQL) e P0.8 (dependências vulneráveis).
