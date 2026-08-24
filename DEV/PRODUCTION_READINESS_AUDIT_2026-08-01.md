# Auditoria de prontidão para produção — WooMed

Data da auditoria: 2026-08-01
Escopo: repositório local `C:/Users/paulo/woomed`
Modalidade: consultiva, sem deploy, sem migrações e sem acesso destrutivo a dados
Decisão: **NO-GO para produção**

## Resumo executivo

O sistema possui uma base funcional relevante: frontend React/Vite, API Express, persistência PostgreSQL/Supabase, bridge WhatsApp em Go, Docker, CI e 202 testes automatizados passando. Entretanto, a versão atual não deve ser promovida para produção antes da correção dos bloqueadores P0.

Os riscos mais graves são:

1. Credenciais reais estão presentes em configuração versionada e no histórico Git.
2. Operações genéricas por ID não aplicam filtro de `tenant_id`, criando risco de IDOR e acesso entre clínicas.
3. Documentos de pacientes são publicados por uma rota estática sem autenticação.
4. Tokens JWT são gravados como identificadores de eventos de auditoria.
5. Existem dois modelos de migração/RLS divergentes e o isolamento real no runtime não está comprovado.
6. O “backup automático” cobre o arquivo JSON, não o PostgreSQL usado em produção.
7. Respostas autenticadas de `/api` podem permanecer no cache do PWA por 24 horas.
8. Há 14 vulnerabilidades de dependências conhecidas, sendo 9 de severidade alta.
9. Segredos de gateway de pagamento são descriptografados e devolvidos ao navegador.
10. Suspensão, cancelamento, trial e limites de plano não são aplicados por um gate central confiável.

## Baseline verificado

| Verificação | Resultado | Observação |
|---|---:|---|
| `npm run lint` | passou | É apenas `tsc --noEmit`; `strict: true` não está habilitado. |
| `npm run build` | passou | Há avisos de `NODE_ENV`, chunks circulares e importação dinâmica sem efeito. |
| `npm test` | passou | 8 arquivos e 202 testes; não há frontend unitário, E2E ou cobertura configurada. |
| `npm run test:smoke` | passou | Contém falso positivo: aceita `strict` ausente como sucesso. |
| `npm run security:audit` | passou com 6 avisos | É uma inspeção textual simples e não substitui SAST, SCA ou testes de autorização. |
| `npm run security:test` | falhou | Depende de servidor ativo e não prepara ambiente isolado. |
| `npm audit --audit-level=moderate` | falhou | 14 vulnerabilidades: 9 altas, 2 moderadas e 3 baixas. |
| Gitleaks redigido | 28 achados | Abrange 59 commits; inclui achados reais e possíveis falsos positivos a triar. |
| `docker compose config --quiet` | passou com aviso | O campo `version` está obsoleto. |
| `go test ./...` | passou | O bridge não possui arquivos de teste. |
| `go vet ./...` | passou | Sem achados no baseline. |

Relatório bruto redigido: `security-reports/gitleaks.json`.

## Mapa de arquitetura observado

- `src/`: SPA React 19, Vite, React Query e PWA.
- `server.ts` e `server/`: API Express, autenticação JWT/MFA, regras de plano, jobs, IA, LGPD, backup e acesso a dados.
- `server/migrations/`: schema aplicado automaticamente pelo runtime Node.
- `supabase/migrations/`: schema alternativo/expandido com políticas Supabase RLS.
- `whatsmeow-bridge/`: serviço Go separado para WhatsApp.
- `.github/workflows/`: dois pipelines parcialmente sobrepostos de build/publicação.
- `docker-compose.yml` e `deploy/`: definições divergentes para Swarm/Portainer.

O runtime suporta simultaneamente PostgreSQL, Supabase REST com service role e fallback JSON. Essa flexibilidade amplia o risco de divergência de dados, autorização e backup.

## Achados P0 — bloqueiam produção

### P0.1 — Segredos expostos no repositório e histórico

Evidências:

- `docker-compose.yml:14-28` contém credenciais de backend diretamente no YAML.
- `docker-compose.yml:74` repete um segredo do webhook.
- `DEV/WORKLOG.md` contém credenciais históricas em texto.
- O Gitleaks encontrou 28 ocorrências em 59 commits, incluindo JWTs e chaves genéricas.

Impacto: acesso ao banco, service role, falsificação de JWT/webhook, descriptografia de dados e tomada de contas administrativas.

Ação obrigatória: considerar todas as credenciais encontradas comprometidas; revogar/rotacionar banco, Supabase, JWT, criptografia, webhook e contas administrativas; remover valores do estado atual; decidir e executar limpeza do histórico; invalidar sessões antigas; guardar segredos em Docker/Portainer/GitHub Secrets.

### P0.2 — IDOR e isolamento multi-tenant incompleto

Evidências:

- `server/supabase.ts:72-76` busca por ID sem `tenant_id`.
- `server/supabase.ts:96-108` atualiza por ID sem `tenant_id`.
- `server/supabase.ts:111-115` exclui por ID sem `tenant_id`.
- `server/data-service.ts:536-565` não recebe tenant em update/delete genéricos.
- `server/generic-crud.ts:42-89` usa essas operações diretamente.
- `server/migrations/0004_rls_policies.sql` depende de `app.current_tenant_id`, mas não há `SET LOCAL`/`set_config` no runtime.
- 25 tabelas de `003_complete_360.sql` e 3 tabelas de `006_whatsapp_tables.sql` são criadas sem RLS nesse caminho de migração.

Impacto: leitura, alteração ou exclusão de registros de outra clínica quando um ID válido for conhecido.

Ação obrigatória: tornar tenant obrigatório na camada de repositório; incluir `tenant_id` em todas as operações; escolher um modelo RLS canônico; adicionar testes reais com dois tenants no PostgreSQL para leitura, criação, atualização e exclusão.

### P0.3 — Documentos clínicos publicamente acessíveis

Evidências:

- `server.ts:83-84` expõe todo o diretório `/uploads` com `express.static`.
- `server/routes/phase2.ts:20-68` salva documentos de pacientes nesse diretório e retorna a URL pública.
- O filtro de upload em `server/routes/phase2.ts:33-38` aceita MIME **ou** extensão, sem validar assinatura real do arquivo.

Impacto: vazamento de documentos e dados sensíveis de saúde.

Ação obrigatória: remover publicação estática; servir arquivos por controller autenticado com tenant, paciente e permissão; usar nome opaco; validar assinatura/MIME/extensão; adicionar proteção contra malware e limites; preferir storage privado com URL assinada curta.

### P0.4 — JWT armazenado no log de auditoria

Evidência: `server/routes/phase1.ts:154-156` passa o token de acesso como `entityId` do evento de login.

Impacto: qualquer leitor do log de auditoria pode reutilizar a sessão enquanto o token for válido; backups e exports podem perpetuar o segredo.

Ação obrigatória: registrar apenas `jti` não reutilizável ou hash/fingerprint; expurgar tokens persistidos; invalidar as chaves/sessões expostas.

### P0.5 — Migrações, readiness e schema divergentes

Evidências:

- `server/database.ts:237-255` executa um conjunto de migrações diferente de `scripts/apply-migrations.mjs:57-60`.
- O script manual omite as migrações Supabase de CRM/LGPD mais recentes.
- `server/database.ts:252-254` captura erro de migração e continua.
- `server.ts:150-175` abre a porta antes de concluir migrações e permanece ativo após falha final.
- `/api/health`, em `server/routes/index.ts:23-25`, não verifica banco, schema, fila, disco ou bridge.
- O onboarding em `server/routes/onboarding.ts:123-181` não usa transação para criar tenant e usuário.

Impacto: instância “saudável” com schema incompleto, dados órfãos e falhas parciais após deploy.

Ação obrigatória: uma única trilha transacional e idempotente de migração; falhar o deploy em erro; separar liveness/readiness; bloquear tráfego até schema pronto; adicionar rollback/compatibilidade expand-contract.

### P0.6 — Backup não protege o banco de produção

Evidências:

- `server/backup.ts:41-64` chama `loadData()` e grava JSON criptografado.
- `server/backup.ts:96-104` restaura somente `dataFile`.
- Não há backup PostgreSQL gerenciado, cópia externa, teste automatizado de restore ou evidência de RPO/RTO.

Impacto: falsa sensação de recuperação; perda de dados clínicos após falha do banco.

Ação obrigatória: backup PostgreSQL consistente, criptografado, externo e monitorado; restore drill em ambiente isolado; inventário de volumes do WhatsApp e documentos; alvo inicial RPO ≤ 1 hora e RTO ≤ 4 horas, sujeito a validação de negócio.

### P0.7 — Cache PWA de APIs autenticadas

Evidência: `vite.config.ts:81-92` aplica `NetworkFirst` a qualquer URL `/api/` e mantém até 100 respostas por 24 horas.

Impacto: dados clínicos persistidos no dispositivo, respostas obsoletas e exposição entre usuários do mesmo navegador.

Ação obrigatória: nunca armazenar respostas autenticadas/sensíveis no service worker; permitir cache somente para recursos públicos explicitamente listados; limpar caches antigos durante a migração.

### P0.8 — Dependências vulneráveis

O `npm audit` identificou vulnerabilidades altas em componentes que incluem upload, WebSocket, build e roteamento. Destaques: `multer`, `ws`, `vite`, `react-router`, `postcss`, `protobufjs`, `fast-uri` e transitivas.

Ação obrigatória: atualizar em lotes controlados, revisar mudanças incompatíveis, gerar SBOM e zerar vulnerabilidades críticas/altas alcançáveis antes da liberação.

### P0.9 — Segredos de pagamento devolvidos ao cliente

Evidências:

- `server/routes/phase2.ts:294-297` descriptografa chaves e webhook secrets antes de responder ao GET.
- `server/routes/phase2.ts:300-309` devolve novamente os valores descriptografados após criação.
- `server/routes/phase2.ts:312-324` devolve os valores descriptografados após atualização.
- A role `finance` também pode consultar e configurar esses segredos.

Impacto: exfiltração de credenciais financeiras por navegador comprometido, extensão, XSS, usuário interno ou log de rede.

Ação obrigatória: segredos de gateway permanecem exclusivamente no backend; a UI recebe apenas estado mascarado, identificador e últimos caracteres não sensíveis; restringir configuração a permissão específica; rotacionar qualquer chave já exposta ao browser.

### P0.10 — Entitlements e ciclo de vida do tenant não são confiáveis

Evidências:

- `server/plan-guard.ts:14-73` consulta `loadData()` e não valida status, trial expirado ou subscription ativa.
- Tenant sem plano conhecido cai no plano STARTER, e limite ausente/zero é tratado como ilimitado.
- O bloqueio não é middleware global; apenas algumas rotas usam `featureGuard`/`limitGuard`.
- O cadastro público cria trial de 14 dias, mas não há gate central comprovando expiração.

Impacto: tenant suspenso/cancelado ou com trial vencido continua usando recursos; limites e cobrança podem divergir da realidade do banco.

Ação obrigatória: fonte canônica de subscription/entitlement no backend; middleware central para estado do tenant; fail-closed para plano inválido; concorrência segura em quotas; testes de trial, past_due, suspensão, cancelamento e limites.

## Achados P1 — necessários antes do lançamento geral

### Segurança e autenticação

- `server/auth.ts:90-95` aceita comparação com senha em texto puro quando o hash não é bcrypt.
- `server/auth.ts:100-145` não fixa issuer, audience e algoritmo aceito do JWT.
- A lista de refresh tokens usados é apenas memória local; reinício ou múltiplas réplicas removem a proteção contra replay.
- `server/routes/phase1.ts:167-177` não demonstra vínculo efetivo entre `mfaToken` e `userId` antes de emitir tokens.
- Rotas retornam detalhes internos de banco, por exemplo `server/routes/onboarding.ts:146-180` e `server/routes/phase1.ts:157-163`.
- Cadastro público de clínica em `server/routes/onboarding.ts:35-241` precisa de política explícita contra abuso: verificação de e-mail, CAPTCHA/risk scoring, antifraude, idempotência e limites.
- A conexão PostgreSQL usa `rejectUnauthorized: false` em `server/database.ts:74-82`.

### Testes e qualidade

- Não há testes frontend em `src/`, E2E/Playwright ou configuração de cobertura.
- Não há auditoria automatizada de acessibilidade, responsividade ou Lighthouse.
- `scripts/test-smoke.mjs:70` considera `strict` ausente como sucesso.
- `tests/crud-routes.test.ts:996-1007` aceita simultaneamente 200 ou 403 em um teste de autorização.
- `tests/crud-routes.test.ts:1025-1035` tem nome e expectativa contraditórios.
- Os testes de isolamento em `tests/multi-tenant.test.ts` exercitam funções em memória, não policies/queries reais.
- O teste de segurança não sobe nem derruba um ambiente isolado.
- O bridge Go não possui testes.

### CI/CD e infraestrutura

- `.github/workflows/ci.yml` e `.github/workflows/docker-push.yml` publicam imagens com nomes e fluxos diferentes.
- Deploy usa tags mutáveis `latest`; não há promoção por digest, aprovação de ambiente ou rollback automatizado.
- Não há Gitleaks, SCA bloqueante, Trivy, SBOM, assinatura/proveniência de imagem ou verificação de migração no CI.
- GitHub Actions usam tags de versão, não SHA imutável.
- Containers não declaram usuário não-root, healthchecks, limites de recursos ou filesystem somente leitura.
- `deploy/portainer-stack.ready-external-networks.yml` é um artefato inválido versionado.
- `deploy/README.md` descreve PostgreSQL interno, mas `deploy/portainer-stack.yml` não contém serviço PostgreSQL.

### Operação e observabilidade

- Não há agregação estruturada de logs, métricas técnicas, tracing, alertas, Sentry/APM ou SLOs documentados.
- Não há monitoramento de falha de backup, atraso de jobs, fila WhatsApp, taxa de erro, latência ou esgotamento do pool.
- O shutdown não fecha explicitamente HTTP, pool PostgreSQL, scheduler e timers antes do `process.exit`.
- Não há runbook validado para incidente, rollback, restauração, rotação de segredo e indisponibilidade de provedores.

### Privacidade e LGPD

- O produto processa prontuários, documentos, CPF, mensagens, IA e dados financeiros, mas não há mapa de dados, registro de operações, bases legais por finalidade, política de retenção completa, registro de fornecedores, RIPD ou playbook de titulares/incidentes versionados.
- É necessário comprovar que prompts e integrações de IA não enviam dados além do necessário e que contratos/transferências internacionais estão documentados.
- A aplicação possui módulos LGPD, mas presença de telas/tabelas não equivale a conformidade jurídica. A validação formal deve envolver o responsável jurídico/encarregado.

### Manutenibilidade e documentação

- `tsconfig.json` não habilita strict mode e tolera `any`, retornos implícitos e parâmetros/locais não usados.
- O README principal ainda é o template do AI Studio e não descreve operação real.
- Há texto com codificação quebrada em documentação e strings.
- O `DEV/WORKLOG.md` registra credenciais e afirma builds sem avisos que não correspondem ao baseline atual.

## Pontos positivos existentes

- Helmet, CORS, rate limiting, validação Zod e separação de rotas já existem.
- O build e os 202 testes atuais passam.
- Há testes básicos de autenticação, RBAC e regras de tenant em memória.
- Migrações Supabase recentes possuem quantidade relevante de policies RLS.
- Secrets por arquivo/Docker são parcialmente suportados.
- O bridge Go passa em `go vet` e compila pelo `go test`.
- Há criptografia AES-GCM para alguns dados/configurações e trilha de auditoria.

## Decisão de release

**NO-GO.** Nenhum deploy público deve ser promovido até que todos os itens P0 tenham evidência de correção e os gates de segurança, isolamento, restore e rollback tenham passado em staging representativo.

Plano detalhado: `.omx/plans/production-readiness-remediation-plan.md`.
