import { callWhatsmeowBridge } from '../../../../whatsapp-utils';
import {
  MessagingProvider,
  SendMessageInput,
  SendResult,
  NormalizedWebhookEvent,
  ProviderCapabilities,
  QrCode,
  MessagingConnection,
} from '../../contracts';

interface SendResponse {
  ok?: boolean;
  messageId?: string;
  id?: string;
  error?: string;
}

function toEventType(value: unknown): NormalizedWebhookEvent['event'] {
  const raw = String(value ?? '').toLowerCase();
  if (raw === 'delivered') return 'delivered';
  if (raw === 'read') return 'read';
  if (raw === 'failed') return 'failed';
  if (raw === 'sent' || raw === 'accepted') return 'sent';
  return 'received';
}

export class LegacyWhatsmeowProvider implements MessagingProvider {
  readonly kind = 'legacy_whatsmeow' as const;
  readonly name = 'WhatsMeow Legacy Bridge';

  getCapabilities(): ProviderCapabilities {
    return { sendText: true, sendMedia: true, receiveWebhook: true, manageConnections: true, statusEvents: false };
  }

  async sendText(input: SendMessageInput): Promise<SendResult> {
    try {
      const response = await callWhatsmeowBridge<SendResponse>('/messages/send', {
        method: 'POST',
        body: JSON.stringify({ connectionId: input.connectionId, to: input.to, text: input.text }),
      });
      const providerMessageId = response?.messageId || response?.id;
      return { ok: true, status: 'accepted', providerMessageId, accepted: true };
    } catch (error: any) {
      return { ok: false, status: 'failed', accepted: false, error: error?.message || 'Falha no envio WhatsMeow legacy' };
    }
  }

  async sendMedia(input: SendMessageInput & { media: any }): Promise<SendResult> {
    try {
      const response = await callWhatsmeowBridge<SendResponse>('/messages/send', {
        method: 'POST',
        body: JSON.stringify({
          connectionId: input.connectionId,
          to: input.to,
          text: input.text || '',
          mediaUrl: input.media?.url,
          mediaType: input.media?.mimeType,
          fileName: input.media?.fileName,
        }),
      });
      const providerMessageId = response?.messageId || response?.id;
      return { ok: true, status: 'accepted', providerMessageId, accepted: true };
    } catch (error: any) {
      return { ok: false, status: 'failed', accepted: false, error: error?.message || 'Falha no envio de midia WhatsMeow legacy' };
    }
  }

  async receiveWebhook(input: { connectionId?: string; raw: unknown }): Promise<NormalizedWebhookEvent | null> {
    const raw = (input.raw ?? {}) as Record<string, unknown>;
    const conversationJid = String(raw.chatId || raw.remoteJid || raw.from || '') || undefined;
    const messageId = String(raw.messageId || raw.id || '') || undefined;
    const text = String(raw.text || raw.body || raw.conversation || '') || undefined;
    const type = String(raw.type || raw.messageType || 'text') || 'text';
    const timestamp = raw.timestamp ? String(raw.timestamp) : new Date().toISOString();
    const event = toEventType(raw.event || raw.status);
    const failed = event === 'failed';
    const delivered = event === 'delivered' || event === 'sent';
    return {
      provider: 'legacy_whatsmeow',
      event,
      connectionId: input.connectionId,
      conversationId: conversationJid,
      messageId,
      providerMessageId: messageId,
      fromJid: conversationJid,
      toJid: conversationJid,
      fromMe: Boolean(raw.fromMe),
      text,
      type,
      timestamp,
      status: failed ? 'failed' : delivered ? 'delivered' : event,
      error: failed ? String(raw.error || raw.errorMessage || '') : undefined,
      raw,
    };
  }

  async createConnection(input: any): Promise<MessagingConnection> {
    return {
      id: String(input?.phone || input?.connectionId || 'legacy'),
      tenantId: String(input?.tenantId || ''),
      unitId: input?.unitId,
      departmentId: input?.departmentId,
      provider: 'legacy_whatsmeow',
      phone: String(input?.phone || ''),
      status: 'disconnected',
      lastActivityAt: new Date().toISOString(),
    };
  }

  async getConnectionStatus(connectionId: string): Promise<MessagingConnection | null> {
    try {
      const status = await callWhatsmeowBridge<{ status?: string }>(`/sessions/${connectionId}`);
      return {
        id: connectionId,
        tenantId: '',
        provider: 'legacy_whatsmeow',
        phone: connectionId,
        status: (status?.status as any) || 'disconnected',
        lastActivityAt: new Date().toISOString(),
      };
    } catch {
      return null;
    }
  }

  async getConnectionQrCode(connectionId: string): Promise<QrCode | null> {
    try {
      const qr = await callWhatsmeowBridge<{ qrCode?: string; code?: string }>(`/sessions/${connectionId}/qr`);
      return { connectionId, code: qr?.qrCode || qr?.code || '' };
    } catch {
      return null;
    }
  }

  async disconnectConnection(connectionId: string): Promise<{ ok: boolean }> {
    try {
      await callWhatsmeowBridge(`/sessions/${connectionId}/end`, { method: 'POST', body: JSON.stringify({}) });
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }
}