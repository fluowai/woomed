import { SaaSPlan, Tenant } from "../src/types";

const ASAAS_URL = process.env.ASAAS_ENV === 'production' 
  ? 'https://api.asaas.com/v3' 
  : 'https://sandbox.asaas.com/api/v3';

const getAsaasHeaders = () => {
  const apiKey = process.env.ASAAS_API_KEY;
  if (!apiKey) {
    throw new Error('ASAAS_API_KEY nao esta configurada');
  }
  return {
    'Content-Type': 'application/json',
    'access_token': apiKey
  };
};

export async function createAsaasCustomer(tenant: Tenant) {
  try {
    const response = await fetch(`${ASAAS_URL}/customers`, {
      method: 'POST',
      headers: getAsaasHeaders(),
      body: JSON.stringify({
        name: tenant.legalName || tenant.tradeName,
        email: tenant.ownerEmail,
        phone: tenant.phone,
        cpfCnpj: tenant.document,
        externalReference: tenant.id
      })
    });

    const data = await response.json();
    if (!response.ok) {
      console.error('Asaas createCustomer error:', data);
      throw new Error(data.errors?.[0]?.description || 'Erro ao criar cliente no Asaas');
    }

    return data;
  } catch (error) {
    console.error('Erro na integracao com Asaas (createCustomer):', error);
    throw error;
  }
}

export async function createAsaasSubscription(customerId: string, plan: SaaSPlan) {
  try {
    const nextDueDate = new Date();
    nextDueDate.setDate(nextDueDate.getDate() + 14);
    const formattedNextDueDate = nextDueDate.toISOString().split('T')[0];

    const response = await fetch(`${ASAAS_URL}/subscriptions`, {
      method: 'POST',
      headers: getAsaasHeaders(),
      body: JSON.stringify({
        customer: customerId,
        billingType: 'UNDEFINED',
        value: plan.priceCents / 100,
        nextDueDate: formattedNextDueDate,
        cycle: plan.billingInterval === 'year' ? 'YEARLY' : 'MONTHLY',
        description: `Assinatura Woomed - Plano ${plan.name}`,
        externalReference: plan.id
      })
    });

    const data = await response.json();
    if (!response.ok) {
      console.error('Asaas createSubscription error:', data);
      throw new Error(data.errors?.[0]?.description || 'Erro ao criar assinatura no Asaas');
    }

    return data;
  } catch (error) {
    console.error('Erro na integracao com Asaas (createSubscription):', error);
    throw error;
  }
}
