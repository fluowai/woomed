import { describe, it, expect } from 'vitest';
import { evaluateEntitlement, resolveTenantEntitlement } from '../server/entitlements';
import { DEFAULT_SAAS_PLANS } from '../server/saas-defaults';
import type { SaaSPlan, Tenant } from '../src/types';

function makeTenant(overrides: Partial<Tenant> = {}): Tenant {
  return {
    id: 'tenant-1',
    slug: 'tenant-1',
    legalName: 'Tenant 1',
    tradeName: 'Tenant 1',
    status: 'active',
    planId: 'plan-professional',
    timezone: 'America/Sao_Paulo',
    locale: 'pt-BR',
    settings: {},
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  } as Tenant;
}

function makePlan(overrides: Partial<SaaSPlan> = {}): SaaSPlan {
  return { ...DEFAULT_SAAS_PLANS[1], ...overrides } as SaaSPlan;
}

describe('evaluateEntitlement', () => {
  it('allows active tenant with active plan', () => {
    const decision = evaluateEntitlement({ tenant: makeTenant(), plan: makePlan() });
    expect(decision.allowed).toBe(true);
    expect(decision.code).toBe('OK');
  });

  it('blocks suspended tenant', () => {
    const decision = evaluateEntitlement({ tenant: makeTenant({ status: 'suspended' }), plan: makePlan() });
    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe('TENANT_SUSPENDED');
  });

  it('blocks cancelled tenant', () => {
    const decision = evaluateEntitlement({ tenant: makeTenant({ status: 'cancelled' }), plan: makePlan() });
    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe('TENANT_CANCELLED');
  });

  it('blocks past_due tenant', () => {
    const decision = evaluateEntitlement({ tenant: makeTenant({ status: 'past_due' }), plan: makePlan() });
    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe('TENANT_PAST_DUE');
  });

  it('allows trial in the future', () => {
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const decision = evaluateEntitlement({ tenant: makeTenant({ status: 'trialing', trialEndsAt: future }), plan: makePlan() });
    expect(decision.allowed).toBe(true);
    expect(decision.code).toBe('OK');
  });

  it('blocks expired trial', () => {
    const past = new Date(Date.now() - 1000).toISOString();
    const decision = evaluateEntitlement({ tenant: makeTenant({ status: 'trialing', trialEndsAt: past }), plan: makePlan() });
    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe('TRIAL_EXPIRED');
  });

  it('blocks unknown tenant when fail-closed', () => {
    const decision = evaluateEntitlement({ tenant: null, plan: null, allowMissingTenant: false });
    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe('TENANT_NOT_FOUND');
  });

  it('allows unknown tenant when explicitly permitted (non-production)', () => {
    const decision = evaluateEntitlement({ tenant: null, plan: null, allowMissingTenant: true });
    expect(decision.allowed).toBe(true);
    expect(decision.code).toBe('TENANT_UNMANAGED');
  });

  it('fails closed when plan is missing', () => {
    const decision = evaluateEntitlement({ tenant: makeTenant(), plan: null });
    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe('PLAN_NOT_FOUND');
  });

  it('blocks inactive plan', () => {
    const decision = evaluateEntitlement({ tenant: makeTenant(), plan: makePlan({ isActive: false }) });
    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe('PLAN_INACTIVE');
  });

  it('blocks invalid tenant status', () => {
    const decision = evaluateEntitlement({ tenant: makeTenant({ status: 'weird' as any }), plan: makePlan() });
    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe('INVALID_STATUS');
  });
});

describe('resolveTenantEntitlement', () => {
  const data = {
    tenants: [makeTenant(), makeTenant({ id: 'tenant-suspended', status: 'suspended' })],
    plans: DEFAULT_SAAS_PLANS,
  };

  it('resolves active tenant and plan', () => {
    const decision = resolveTenantEntitlement(data, 'tenant-1');
    expect(decision.allowed).toBe(true);
    expect(decision.plan?.id).toBe('plan-professional');
  });

  it('blocks known suspended tenant even in non-production', () => {
    const decision = resolveTenantEntitlement(data, 'tenant-suspended');
    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe('TENANT_SUSPENDED');
  });

  it('allows unknown tenant in non-production', () => {
    const decision = resolveTenantEntitlement(data, 'tenant-desconhecido');
    expect(decision.allowed).toBe(true);
    expect(decision.code).toBe('TENANT_UNMANAGED');
  });

  it('allows requests without tenant context', () => {
    const decision = resolveTenantEntitlement(data, undefined);
    expect(decision.allowed).toBe(true);
    expect(decision.code).toBe('OK');
  });
});