import { NextFunction, Response } from "express";
import { loadData } from "./data";
import { mergeDefaultPlans } from "./saas-defaults";
import { SaaSPlan, Tenant } from "../src/types";
import { AuthedRequest } from "./middleware";
import { resolveTenantEntitlement } from "./entitlements";

export function resolveTenantPlan(data: Awaited<ReturnType<typeof loadData>>, tenantId?: string): { plan: SaaSPlan | undefined; allowed: boolean; reason?: string } {
  if (!tenantId || !data) return { plan: undefined, allowed: true };
  const tenants = Array.isArray(data.tenants) ? data.tenants : [];
  const tenant = tenants.find(item => item.id === tenantId);
  const plans = mergeDefaultPlans(data.plans);
  const plan = tenant?.planId ? plans.find(p => p.id === tenant.planId) : undefined;
  if (!plan) return { plan: undefined, allowed: true };
  const now = new Date();
  const trialEnds = tenant.trialEndsAt ? new Date(tenant.trialEndsAt) : null;
  const isTrialExpired = trialEnds && now > trialEnds;
  const isSuspended = tenant.status === 'suspended' || tenant.status === 'cancelled';
  const pastDue = tenant.status === 'past_due';
  const allowed = !isSuspended && !isTrialExpired && !pastDue;
  return { plan, allowed, reason: allowed ? undefined : trialEnds ? `Trial expirado em ${trialEnds.toLocaleDateString()}` : pastDue ? 'Plano com pagamento em atraso' : 'Plano suspenso ou cancelado' };
}

export function hasSpecialtyFeature(data: Awaited<ReturnType<typeof loadData>>, tenantId: string, feature: string): boolean {
  if (!tenantId || !data) return false;
  const tenants = Array.isArray(data.tenants) ? data.tenants : [];
  const tenant = tenants.find(item => item.id === tenantId);
  if (!tenant || !tenant.specialtyId) return false;
  const features = Array.isArray(data?.specialtyFeatures) ? data.specialtyFeatures : [];
  const featureConfig = features.find(f => f.specialtyId === tenant.specialtyId && f.featureName === feature);
  return !!(featureConfig && featureConfig.isEnabled);
}

export async function requireFeature(feature: string, req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user?.tenantId) return next();
  if (req.user.role === "super_admin") return next();
  const data = await loadData();
  const entitlement = resolveTenantEntitlement(data, req.user.tenantId);
  if (!entitlement.allowed) {
    return res.status(402).json({ error: entitlement.reason, code: entitlement.code });
  }
  const plan = entitlement.plan;
  if (plan && plan.features?.[feature] === false) {
    return res.status(402).json({ error: "Recurso indisponivel no plano atual.", code: "PLAN_FEATURE_DISABLED", feature });
  }
  if (!hasSpecialtyFeature(data, req.user.tenantId, feature)) {
    return res.status(403).json({ error: `Recurso indisponivel para esta especialidade.`, code: "SPECIALTY_FEATURE_RESTRICTED", feature });
  }
  next();
}

export function featureGuard(feature: string) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    requireFeature(feature, req, res, next).catch(next);
  };
}

export type GuardEntity = "users" | "patients" | "doctors" | "agents" | "whatsapp_connections";

export async function requireLimit(entity: GuardEntity, req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user?.tenantId) return next();
  if (req.user.role === "super_admin") return next();
  const data = await loadData();
  const decision = resolveTenantEntitlement(data, req.user.tenantId);
  if (!decision.allowed) {
    return res.status(402).json({ error: decision.reason, code: decision.code });
  }
  const plan = decision.plan;
  if (!plan) return next();

  const rawLimit = plan.limits?.[entity];
  const limit = Number(rawLimit);
  if (!Number.isFinite(limit)) {
    return res.status(402).json({ error: "Limite do plano nao configurado para este recurso.", code: "PLAN_LIMIT_INVALID", entity });
  }

  const users = Array.isArray(data?.users) ? data.users : [];
  const patients = Array.isArray(data?.patients) ? data.patients : [];
  const doctors = Array.isArray(data?.doctors) ? data.doctors : [];
  const serviceAgents = Array.isArray(data?.serviceAgents) ? data.serviceAgents : [];
  const whatsappConnections = Array.isArray(data?.whatsappConnections) ? data.whatsappConnections : [];

  let count = 0;
  if (entity === "users") {
    count = users.filter(user => user.tenantId === req.user!.tenantId).length;
  } else if (entity === "patients") {
    count = patients.filter(patient => (patient as any).tenantId === req.user!.tenantId).length;
  } else if (entity === "doctors") {
    count = doctors.filter(doctor => (doctor as any).tenantId === req.user!.tenantId).length;
  } else if (entity === "agents") {
    count = serviceAgents.filter(agent => (agent as any).tenantId === req.user!.tenantId).length;
  } else if (entity === "whatsapp_connections") {
    count = whatsappConnections.filter(conn => (conn as any).tenantId === req.user!.tenantId).length;
  }

  if (count >= limit) {
    const labels: Record<GuardEntity, string> = {
      users: "usuarios de sistema",
      patients: "pacientes",
      doctors: "medicos/profissionais",
      agents: "agentes de IA",
      whatsapp_connections: "conexoes de WhatsApp"
    };
    return res.status(402).json({
      error: `Limite do plano atingido para ${labels[entity] || entity}. (Limite: ${limit})`,
      code: "PLAN_LIMIT_REACHED",
      entity,
      limit,
      current: count
    });
  }
  next();
}

export function limitGuard(entity: GuardEntity) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    requireLimit(entity, req, res, next).catch(next);
  };
}