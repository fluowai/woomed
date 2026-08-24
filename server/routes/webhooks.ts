import { Express, Request, Response } from "express";
import { loadData, saveData } from "../data";
import { isDatabaseAvailable, query, supabaseRestUpdate } from "../database";
import { Tenant } from "../../src/types";

// Essa rota recebe os webhooks do Asaas
export function registerWebhookRoutes(app: Express) {
  app.post("/api/v2/webhooks/asaas", async (req: Request, res: Response) => {
    try {
      // 1. Validação do Token do Asaas (Opcional mas recomendado)
      const expectedToken = process.env.ASAAS_WEBHOOK_TOKEN;
      if (expectedToken) {
        const receivedToken = req.headers['asaas-access-token'];
        if (receivedToken !== expectedToken) {
          return res.status(401).json({ error: 'Token invalido' });
        }
      }

      const { event, payment } = req.body;
      if (!event || !payment) {
        return res.status(400).json({ error: 'Payload invalido' });
      }

      console.log(`Webhook Asaas Recebido: ${event} para o cliente ${payment.customer}`);

      const data = await loadData();
      
      // Encontrar o tenant correspondente pelo asaasCustomerId
      const tenantIdx = data.tenants.findIndex((t: Tenant) => t.asaasCustomerId === payment.customer);
      
      if (tenantIdx === -1) {
        // Ignora webhooks de clientes não encontrados na base local
        return res.status(200).json({ ok: true });
      }

      const tenant = data.tenants[tenantIdx];
      let newStatus = tenant.status;

      switch (event) {
        case 'PAYMENT_RECEIVED':
        case 'PAYMENT_CONFIRMED':
          newStatus = 'active';
          break;
        case 'PAYMENT_OVERDUE':
          newStatus = 'past_due';
          break;
        case 'PAYMENT_DELETED':
          newStatus = 'cancelled';
          break;
        default:
          // Outros eventos (ex: PAYMENT_CREATED) não alteram o status diretamente
          return res.status(200).json({ ok: true });
      }

      if (newStatus !== tenant.status) {
        tenant.status = newStatus;
        
        // Salvar no JSON
        await saveData(data);

        // Salvar no Banco (Postgres)
        if (isDatabaseAvailable()) {
          try {
            await query("UPDATE tenants SET status = $1 WHERE id = $2", [newStatus, tenant.id]);
          } catch (e) {
            console.error("Falha ao atualizar tenant no PG via webhook:", e);
          }
        } else if (process.env.SUPABASE_URL) {
          // Salvar via Supabase REST se Postgres direto não disponível
          try {
            await supabaseRestUpdate("tenants", `id=eq.${tenant.id}`, { status: newStatus });
          } catch (e) {
            console.error("Falha ao atualizar tenant no REST via webhook:", e);
          }
        }
      }

      res.status(200).json({ ok: true });
    } catch (error) {
      console.error("Erro ao processar webhook do Asaas:", error);
      res.status(500).json({ error: "Erro interno ao processar webhook" });
    }
  });
}
