import { SaaSPlan, Tenant } from '../src/types';
import { mergeDefaultPlans } from './saas-defaults';

export interface EntitlementData {
  tenants?: Tenant[];
  plans?: SaaSPlan[];
}

export type EntitlementCode =
  | 'OK'
  | 'TENANT_UNMANAGED'
  | 'TENANT_NOT_FOUND'
  | 'TENANT_SUSPENDED'
  | 'TENANT_CANCELLED'
  | 'TENANT_PAST_DUE'
  | 'TRIAL_EXPIRED'
  | 'INVALID_STATUS'
  | 'PLAN_NOT_FOUND'
  | 'PLAN_INACTIVE';

export interface EntitlementDecision {
  allowed: boolean;
  code: EntitlementCode;
  reason: string;
  tenant?: Tenant;
  plan?: SaaSPlan;
}

export interface EvaluateEntitlementInput {
  tenant?: Tenant | null;
  plan?: SaaSPlan | null;
  now?: Date;
  allowMissingTenant?: boolean;
}

function isTrialExpired(tenant: Tenant, now: Date): boolean {
  if (!tenant.trialEndsAt) return false;
  const endsAt = new Date(tenant.trialEndsAt).getTime();
  if (Number.isNaN(endsAt)) return true;
  return endsAt <= now.getTime();
}

export function evaluateEntitlement(input: EvaluateEntitlementInput): EntitlementDecision {
  const now = input.now || new Date();
  const tenant = input.tenant || undefined;
  const plan = input.plan || undefined;

  if (!tenant) {
    if (input.allowMissingTenant) {
      return { allowed: true, code: 'TENANT_UNMANAGED', reason: 'Tenant sem registro gerenciado; acesso liberado apenas fora de producao.' };
    }
    return { allowed: false, code: 'TENANT_NOT_FOUND', reason: 'Tenant inexistente ou nao provisionado.' };
  }

  if (tenant.status === 'suspended') {
    return { allowed: false, code: 'TENANT_SUSPENDED', reason: 'Tenant suspenso. Regularize a assinatura para retomar o acesso.', tenant, plan };
  }
  if (tenant.status === 'cancelled') {
    return { allowed: false, code: 'TENANT_CANCELLED', reason: 'Tenant cancelado. Reative a assinatura para retomar o acesso.', tenant, plan };
  }
  if (tenant.status === 'past_due') {
    return { allowed: false, code: 'TENANT_PAST_DUE', reason: 'Assinatura com pagamento pendente. Regularize para retomar o acesso.', tenant, plan };
  }
  if (tenant.status === 'trialing') {
    if (isTrialExpired(tenant, now)) {
      return { allowed: false, code: 'TRIAL_EXPIRED', reason: 'Periodo de teste expirado. Escolha um plano para continuar.', tenant, plan };
    }
  } else if (tenant.status !== 'active') {
    return { allowed: false, code: 'INVALID_STATUS', reason: `Status de tenant invalido: ${String(tenant.status)}.`, tenant, plan };
  }

  if (!plan) {
    return { allowed: false, code: 'PLAN_NOT_FOUND', reason: 'Plano do tenant nao encontrado. Acesso negado (fail-closed).', tenant };
  }
  if (plan.isActive === false) {
    return { allowed: false, code: 'PLAN_INACTIVE', reason: 'Plano do tenant esta inativo. Acesso negado.', tenant, plan };
  }

  return { allowed: true, code: 'OK', reason: 'Tenant ativo com plano valido.', tenant, plan };
}

export function resolveTenantEntitlement(data: EntitlementData | null | undefined, tenantId?: string): EntitlementDecision {
  const allowMissingTenant = process.env.NODE_ENV !== 'production';
  if (!tenantId) {
    return { allowed: true, code: 'OK', reason: 'Sem contexto de tenant (acesso global).' };
  }
  const tenants = Array.isArray(data?.tenants) ? data!.tenants : [];
  const tenant = tenants.find((item) => item.id === tenantId) || null;
  const plans = mergeDefaultPlans(data?.plans);
  const plan = tenant?.planId ? plans.find((item) => item.id === tenant.planId) || null : null;
  return evaluateEntitlement({ tenant, plan, allowMissingTenant });
}