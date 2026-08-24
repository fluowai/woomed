# Plano de remediação para produção — WooMed

Data: 2026-08-01
Fonte: `DEV/PRODUCTION_READINESS_AUDIT_2026-08-01.md`
Estado: proposto, ainda não aprovado para execução
Decisão atual: **NO-GO**

## 1. Resultado solicitado e limites

Preparar o WooMed para produção corrigindo riscos de segurança, isolamento multi-tenant, persistência, backup, privacidade, testes, CI/CD, observabilidade e operação.

Este plano não autoriza:

- deploy, push, tag ou publicação de imagem;
- rotação imediata de credenciais em serviços externos;
- reescrita do histórico Git;
- migração, reset ou alteração em banco de produção;
- exclusão de dados, volumes, backups ou sessões reais.

Essas ações exigem aprovação explícita e janela operacional.

## 2. Premissas e decisões pendentes

1. PostgreSQL/Supabase será a fonte canônica; o fallback JSON deve ser removido do caminho de produção.
2. O backend continuará sendo a fronteira privilegiada; service role nunca irá para o navegador.
3. O cadastro público de clínicas precisa ser confirmado como requisito de negócio. Se não for, deve ser fechado por convite.
4. Metas iniciais de continuidade: RPO ≤ 1 hora e RTO ≤ 4 horas; validar custo e criticidade com o maestro.
5. Antes de limpar o histórico, preservar uma referência privada para investigação e coordenar rotação de todas as credenciais.
6. Dados clínicos, documentos, WhatsApp e conteúdo enviado a IA entram no escopo de privacidade e segurança.

## 3. Critérios de aceite de produção

O release só recebe GO quando:

- [ ] Todas as credenciais expostas foram rotacionadas, sessões antigas invalidadas e nenhum segredo real aparece no tree atual.
- [ ] Gitleaks bloqueia novos vazamentos no PR; os 28 achados históricos foram triados e tratados.
- [ ] Toda leitura/mutação por ID exige tenant e testes negativos provam 404/403 entre dois tenants reais.
- [ ] RLS está habilitado e testado em todas as tabelas expostas; nenhuma policy depende de contexto que o runtime não define.
- [ ] Documentos clínicos não são acessíveis sem autenticação e autorização do tenant/paciente.
- [ ] Nenhum JWT, senha, chave ou documento sensível é persistido em logs/auditoria.
- [ ] O navegador nunca recebe segredos de pagamento, service role, IA, SMTP ou webhook; a UI usa apenas valores mascarados.
- [ ] Tenant suspenso/cancelado, trial expirado e subscription inválida são bloqueados centralmente e quotas são atômicas.
- [ ] Uma trilha canônica de migrações executa em transação, registra versão e falha o deploy quando necessário.
- [ ] Readiness retorna não pronto enquanto banco/schema/dependências críticas não estiverem disponíveis.
- [ ] Backup PostgreSQL, documentos e estado WhatsApp possuem retenção, cópia externa e restore drill aprovado dentro de RPO/RTO.
- [ ] O service worker não armazena respostas autenticadas ou dados pessoais/sensíveis.
- [ ] `npm audit` e scanner de imagem não têm achados críticos/altos alcançáveis sem risco aceito e documentado.
- [ ] CI executa lint, typecheck, testes, tenant/RLS, E2E crítico, secret scan, SCA, build de imagens e scan de containers.
- [ ] Imagens são promovidas por digest/commit imutável, com rollback ensaiado.
- [ ] Smoke test de staging cobre login/MFA, criação e isolamento de dados, upload privado, WhatsApp degradável e logout.
- [ ] Alertas e dashboards cobrem disponibilidade, p95/p99, taxa de erro, banco, jobs, WhatsApp, backup e segurança.
- [ ] Artefatos mínimos de LGPD foram validados pelo responsável jurídico/encarregado.
- [ ] Runbooks de deploy, rollback, incidente, restore e rotação foram executados ao menos uma vez em staging.

## 4. Estratégia de execução

### Fase 0 — Congelamento e contenção imediata (P0, antes de qualquer novo release)

Arquivos principais: `docker-compose.yml`, `deploy/`, `DEV/WORKLOG.md`, GitHub/Portainer/Supabase.

1. Suspender promoção automática da branch principal até concluir contenção.
2. Inventariar cada segredo exposto e seu consumidor, sem copiar valores para tickets ou chat.
3. Rotacionar, nesta ordem segura: banco/service role, JWT, encryption master key com plano de recriptografia, webhook WhatsApp, contas administrativas e chaves de IA/e-mail potencialmente relacionadas.
4. Invalidar tokens/sessões emitidos pelas chaves antigas.
5. Substituir valores versionados por referências a secrets; remover credenciais do worklog e scripts utilitários.
6. Decidir limpeza do histórico com coordenação de todos os clones e branches.
7. Ativar Gitleaks local e em CI com baseline revisado, sem ignorar achados reais.

Aceite da fase: nenhuma credencial ativa encontrada no tree ou histórico publicado; evidência de rotação registrada de forma redigida.

### Fase 1 — Isolamento multi-tenant e autorização (P0)

Arquivos principais: `server/supabase.ts`, `server/data-service.ts`, `server/generic-crud.ts`, `server/tenant.ts`, `server/routes/**`, migrations e testes.

1. Alterar contratos de repositório para exigir `tenantId` em `findById`, `update`, `remove` e operações equivalentes.
2. Usar predicado composto `id + tenant_id`; retornar 404 para recurso de outro tenant.
3. Revisar rotas manuais que buscam índices em coleções e todas as APIs de CRM, agentes, WhatsApp, LGPD e portal.
4. Implementar gate central de tenant/subscription com estados `trialing`, `active`, `past_due`, `suspended` e `cancelled`; aplicar fail-closed.
5. Tornar quotas atômicas no banco para impedir estouro por concorrência e cobrir todas as rotas equivalentes.
6. Definir o modelo canônico de RLS:
   - preferido: policies Supabase baseadas em membership/autenticação, com backend privilegiado e autorização explícita; ou
   - conexão PostgreSQL por transação com `SET LOCAL app.current_tenant_id`, nunca variável persistente de sessão em pool.
7. Habilitar RLS e policies em todas as tabelas do caminho realmente implantado, incluindo CRM 360 e WhatsApp.
8. Adicionar índices para `tenant_id`, chaves de ownership e predicados das policies.
9. Criar testes de integração PostgreSQL com tenant A/B para SELECT/INSERT/UPDATE/DELETE, admin e service role.
10. Testar trial expirado, `past_due`, suspensão, cancelamento, mudança de plano e corrida de quota.

Aceite da fase: matriz de autorização 100% verde e tentativa cruzada nunca lê nem modifica registros.

### Fase 2 — Arquivos, autenticação e exposição de dados (P0/P1)

Arquivos principais: `server.ts`, `server/routes/phase2.ts`, `server/auth.ts`, `server/routes/phase1.ts`, `server/audit.ts`, `vite.config.ts`.

1. Remover `express.static` de `/uploads`.
2. Implementar storage privado e download autorizado por tenant/paciente/role; URLs assinadas devem expirar em poucos minutos.
3. Validar conteúdo por magic bytes, MIME e extensão; renomear de forma opaca; adicionar quarentena/antimalware e limites por tenant.
4. Remover tokens de auditoria e expurgar registros antigos; adotar `jti`/fingerprint não reutilizável.
5. Parar de devolver segredos de gateway ao frontend; responder somente com metadados mascarados e restringir a permissão de configuração.
6. Revisar todos os DTOs de configuração para garantir que chaves de IA, SMTP, Supabase e webhooks nunca cruzem a fronteira do backend.
7. Eliminar senha em texto puro e criar migração progressiva de hashes legados.
8. Fixar algoritmo, issuer e audience do JWT; persistir rotação/revogação de refresh token em datastore compartilhado.
9. Vincular e consumir atomicamente o desafio MFA ao usuário, finalidade, TTL e tentativa.
10. Padronizar erros públicos sem detalhes de banco/stack.
11. Remover cache genérico de `/api` no PWA e invalidar `api-cache` já instalado.
12. Definir controles do onboarding público: verificação de e-mail, idempotência, antiabuso e aceite de termos.

Aceite da fase: testes negativos de arquivo, token, MFA, refresh, erro e cache passam; inspeção do navegador não encontra dados autenticados no Cache Storage.

### Fase 3 — Banco, migrações e integridade (P0)

Arquivos principais: `server/database.ts`, `server/migrations/`, `supabase/migrations/`, `scripts/apply-migrations.mjs`, Dockerfiles.

1. Escolher uma única árvore de migrações; mapear e reconciliar todas as tabelas existentes.
2. Criar tabela de controle com checksum, versão e timestamp; proibir alteração retroativa de migração aplicada.
3. Executar cada migração de forma transacional quando suportado; não marcar sucesso parcial.
4. Remover `catch` que converte falha em aviso e continuar somente para erros explicitamente idempotentes.
5. Tornar tenant + usuário do onboarding uma transação atômica.
6. Aplicar estratégia expand-contract para mudanças incompatíveis.
7. Separar `/live` e `/ready`; readiness valida banco, versão do schema e dependências críticas.
8. Fazer o processo recusar tráfego ou encerrar quando o schema obrigatório não estiver pronto.
9. Criar dry-run de migração em cópia anonimizada/efêmera no CI e staging.

Aceite da fase: banco vazio e banco da versão anterior migram sem erro; falha injetada reverte transação e impede readiness.

### Fase 4 — Backup, restauração e continuidade (P0)

Arquivos principais: `server/backup.ts`, `deploy/`, runbooks e infraestrutura do provedor.

1. Substituir o backup JSON como mecanismo principal por backup PostgreSQL/PITR adequado ao provedor.
2. Incluir documentos privados, configurações criptografadas e estado persistente WhatsApp no inventário.
3. Guardar cópia externa com criptografia, retenção, imutabilidade e controle de acesso separado.
4. Monitorar sucesso, idade do último backup e falhas de cópia.
5. Executar restore drill mensal em ambiente isolado e verificar integridade/referências.
6. Definir procedimentos para rotação da chave de criptografia sem perder backups antigos.

Aceite da fase: restore completo medido dentro de RPO ≤ 1h e RTO ≤ 4h, ou metas formalmente revisadas e aprovadas.

### Fase 5 — Dependências, containers e supply chain (P0/P1)

Arquivos principais: `package.json`, `package-lock.json`, `whatsmeow-bridge/go.mod`, Dockerfiles e workflows.

1. Atualizar dependências sem usar `--force` indiscriminadamente; separar upgrades incompatíveis.
2. Testar especificamente upload, WebSocket, React Router, PWA e integrações de IA após upgrades.
3. Gerar SBOM para Node, Go e imagens; executar npm audit/OSV/Trivy.
4. Fixar imagens-base por digest e Actions por SHA revisado.
5. Rodar containers como usuário não-root; reduzir capabilities; filesystem read-only onde possível; tmpfs para temporários.
6. Adicionar healthchecks, limites/reservas de CPU/memória e política de restart/rollback.
7. Assinar imagens e anexar provenance; promover o mesmo digest entre ambientes.

Aceite da fase: zero crítico/alto alcançável, imagens reproduzíveis e scan aprovado.

### Fase 6 — Testes e gates de qualidade (P1)

Arquivos principais: `tests/`, `src/**/*.test.tsx`, `vitest.config.ts`, Playwright e `.github/workflows/`.

1. Corrigir falsos positivos do smoke e nomes/expectativas RBAC.
2. Habilitar TypeScript strict progressivamente, começando por auth, tenant, data e rotas críticas.
3. Adicionar cobertura com thresholds iniciais focados: 90% de branches em auth/tenant/crypto e 80% nos módulos críticos.
4. Adicionar testes frontend para login, erros, permissões, loading e logout.
5. Adicionar E2E para cadastro/login/MFA, clínica A/B, prontuário, documento privado, plano e WhatsApp degradado.
6. Executar security test em stack efêmera, nunca apontando implicitamente para produção.
7. Adicionar testes Go para autenticação do bridge, webhook, lifecycle e persistência.
8. Adicionar teste de concorrência/idempotência para onboarding, jobs e webhooks.
9. Executar axe e testes de teclado/foco nas telas críticas, matriz responsiva e Lighthouse em staging com budgets definidos após o baseline.

Aceite da fase: CI reproduzível, sem teste ambíguo e com cenários críticos negativos.

### Fase 7 — CI/CD e release seguro (P1)

Arquivos principais: `.github/workflows/ci.yml`, `.github/workflows/docker-push.yml`, `deploy/portainer-stack.yml`.

1. Consolidar os workflows e os nomes `woomed-*`/`consultio-*`.
2. Separar CI, build, publicação, deploy staging e promoção produção.
3. Exigir branch protection, review, environment approval e todos os gates.
4. Publicar imagens por SHA/digest; remover `latest` do deploy de produção.
5. Automatizar smoke pós-deploy e rollback para o digest anterior.
6. Definir ordem: migração compatível → API → bridge → frontend → verificação.
7. Remover artefatos inválidos e validar Compose/Swarm no CI.

Aceite da fase: release canário/blue-green em staging, falha de smoke aciona rollback e não há reconstrução entre staging e produção.

### Fase 8 — Observabilidade e operação (P1)

Arquivos principais: logger, middleware, scheduler, bridge, deploy e `DEV/RUNBOOK.md`.

1. Definir SLOs de disponibilidade e latência após baseline de carga; registrar orçamento de erro.
2. Instrumentar métricas: tráfego, 4xx/5xx, p95/p99, pool DB, jobs, WhatsApp, IA, uploads e backup.
3. Adicionar tracing/correlation ID entre frontend, API e bridge.
4. Redigir política de redaction de logs e testar ausência de PII/secrets.
5. Alertar para falha de readiness, backup atrasado, erro de migração, fila parada, uso anormal e tentativa cross-tenant.
6. Implementar graceful shutdown de HTTP, DB, scheduler, timers e bridge.
7. Criar runbooks de incidente, indisponibilidade de fornecedor, restauração e rotação.

Aceite da fase: simulações em staging geram alertas úteis e o plantonista consegue executar os runbooks.

### Fase 9 — Privacidade/LGPD e lançamento controlado (P1)

Arquivos principais: `.lgpd/`, telas/rotas LGPD, termos, fornecedores e operação.

1. Criar mapa de dados e registro de operações: finalidade, origem, base legal, compartilhamento, retenção e exclusão.
2. Mapear controlador, operadores/suboperadores e encarregado.
3. Revisar consentimentos e não usar consentimento como base universal.
4. Criar RIPD para prontuário, WhatsApp, IA e automações de alto risco.
5. Validar aviso de privacidade, direitos do titular, revogação e trilha de atendimento.
6. Revisar IA: minimização/redação de prompts, retenção dos provedores, treinamento, transferências e contratos.
7. Criar registro de fornecedores, transferências, retenção e playbook de incidente.
8. Obter validação jurídica; engenharia não declara conformidade isoladamente.
9. Executar piloto com poucos tenants, feature flags e suporte reforçado antes do lançamento geral.

Aceite da fase: artefatos e fluxos reais alinhados, validação do encarregado/jurídico e piloto sem incidente bloqueador.

## 5. Ordem recomendada e dependências

1. Fase 0 imediatamente.
2. Fases 1 e 2 antes de qualquer dado real novo.
3. Fases 3 e 4 antes de confiar no banco e na recuperação.
4. Fase 5 antes de gerar imagens candidatas.
5. Fases 6 e 7 antes da primeira promoção para staging representativo.
6. Fases 8 e 9 antes do lançamento geral.

As fases podem ter trabalho interno paralelo, mas os gates acima são sequenciais.

## 6. Riscos de execução e mitigação

| Risco | Mitigação |
|---|---|
| Rotação quebra sessões ou dados criptografados | Inventário, chave secundária temporária, recriptografia testada e rollback controlado. |
| Correção de tenant muda muitas APIs | Contrato central no repository, feature flag e testes A/B por rota. |
| Unificação de migrations conflita com bancos existentes | Snapshot, checksum, dry-run em clone e expand-contract. |
| Upgrade de dependências quebra PWA/upload/WebSocket | Lotes pequenos, testes focados e comparação de bundle. |
| Limpeza do histórico interrompe colaboradores | Janela coordenada, backup privado e instruções de reclone. |
| Remoção do fallback JSON revela dependências ocultas | Telemetria temporária, migração explícita e flag somente em staging. |
| Controles LGPD divergem da prática operacional | Mapa factual, revisão com jurídico/encarregado e testes de DSAR. |

## 7. Plano mínimo de verificação final

1. `npm ci`, lint/typecheck strict, unitários e cobertura.
2. Testes de integração com PostgreSQL efêmero e dois tenants.
3. Migração de banco vazio e upgrade da versão anterior.
4. Gitleaks, npm audit/OSV, SAST, Trivy de filesystem/IaC/imagem e SBOM.
5. `go test -race ./...` e `go vet ./...` no bridge.
6. Playwright dos fluxos críticos em staging.
7. Teste de carga com metas definidas após baseline e observação de p95/p99/erros.
8. Restore drill e medição de RPO/RTO.
9. Deploy por digest, smoke pós-deploy e rollback ensaiado.
10. Revisão final de segurança, privacidade e operação com evidências anexadas.

## 8. Go/no-go

**NO-GO agora.** Próxima ação segura: aprovar e executar somente a Fase 0, preservando evidências e coordenando a rotação de credenciais antes de qualquer outra mudança.
