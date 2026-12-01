import { MessagingProvider, SendMessageInput, SendResult, NormalizedWebhookEvent, ProviderCapabilities, QrCode, MessagingConnection } from '../../contracts';

interface MetaSendResponse {
  messages?: Array<{ id?: string }>;
  error?: { message?: string; title?: string };
}

const META_API_VERSION = 'v21.0';
const META_BASE_URL = 'https://graph.facebook.com';

function metaToken(): string {
  return process.env.META_WHATSAPP_ACCESS_TOKEN || process.env.META_ACCESS_TOKEN || '';
}

function metaPhoneNumberId(): string {
  return process.env.META_WHATSAPP_PHONE_NUMBER_ID || process.env.META_PHONE_NUMBER_ID || '';
}

function toEventType(value: unknown): NormalizedWebhookEvent['event'] {
  const raw = String(value ?? '').toLowerCase();
  if (raw === 'delivered') return 'delivered';
  if (raw === 'read') return 'read';
  if (raw === 'failed') return 'failed';
  if (raw === 'sent' || raw === 'accepted') return 'sent';
  return 'received';
}

export class MetaCloudProvider implements MessagingProvider {
  readonly kind = 'meta' as const;
  readonly name = 'Meta WhatsApp Cloud API';

  getCapabilities(): ProviderCapabilities {
    return { sendText: true, sendMedia: true, receiveWebhook: true, manageConnections: false, statusEvents: true };
  }

  async sendText(input: SendMessageInput): Promise<SendResult> {
    const phoneNumberId = metaPhoneNumberId();
    const token = metaToken();
    if (!phoneNumberId || !token) {
      return { ok: false, status: 'failed', accepted: false, error: 'Meta WhatsApp Cloud API nao configurada (PHONE_NUMBER_ID/ACCESS_TOKEN).' };
    }
    try {
      const res = await fetch(`${META_BASE_URL}/${META_API_VERSION}/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: input.to,
          type: 'text',
          text: { body: input.text || '' },
        }),
      });
      const body = (await res.json().catch(() => ({}))) as MetaSendResponse;
      if (!res.ok) {
        return { ok: false, status: 'failed', accepted: false, error: body?.error?.message || `Meta API error ${res.status}` };
      }
      const providerMessageId = body?.messages?.[0]?.id;
      return { ok: true, status: 'accepted', providerMessageId, accepted: true };
    } catch (error: any) {
      return { ok: false, status: 'failed', accepted: false, error: error?.message || 'Falha Meta WhatsApp Cloud API' };
    }
  }

  async sendMedia(input: SendMessageInput & { media: any }): Promise<SendResult> {
    const phoneNumberId = metaPhoneNumberId();
    const token = metaToken();
    if (!phoneNumberId || !token) {
      return { ok: false, status: 'failed', accepted: false, error: 'Meta WhatsApp Cloud API nao configurada (PHONE_NUMBER_ID/ACCESS_TOKEN).' };
    }
    const type = input.media?.mimeType?.startsWith('image/') ? 'image' : 'document';
    const mediaPayload: Record<string, unknown> = { ...(input.media?.url ? { image: { url: input.media.url } } : {}), ...(input.media?.url && type === 'document' ? { document: { url: input.media.url, filename: input.media.fileName || 'documento' } } : {}) };
    try {
      const res = await fetch(`${META_BASE_URL}/${META_API_VERSION}/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: input.to,
          ...(type === 'image' ? { type: 'image', image: { url: input.media?.url || '', caption: input.text || '' } } : { type: 'document', document: { url: input.media?.url || '', filename: input.media?.fileName || 'documento' } }),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as MetaSendResponse;
      if (!res.ok) {
        return { ok: false, status: 'failed', accepted: false, error: body?.error?.message || `Meta API error ${res.status}` };
      }
      const providerMessageId = body?.messages?.[0]?.id;
      return { ok: true, status: 'accepted', providerMessageId, accepted: true };
    } catch (error: any) {
      return { ok: false, status: 'failed', accepted: false, error: error?.message || 'Falha Meta WhatsApp Cloud API (midia)' };
    }
  }

  async receiveWebhook(input: { connectionId?: string; raw: unknown }): Promise<NormalizedWebhookEvent | null> {
    const raw = (input.raw ?? {}) as Record<string, unknown>;
    const entries = Array.isArray(raw.entry) ? raw.entry : [];
    const firstChange = Array.isArray(entries[0]) ? entries[0] : (entries[0] as any)?.changes;
    const changes: any[] = Array.isArray(firstChange) ? firstChange : firstChange ? [firstChange] : [];
    const statusChanges = (raw.status as any[]) || [];
    const statusChange = Array.isArray(statusChanges) ? statusChanges[0] : statusChanges;
    const statusType = String(statusChange?.status || '').toLowerCase();
    const event: NormalizedWebhookEvent['event'] = statusType ? toEventType(statusType) : 'received';
    const statusError = statusType ? (statusType === 'failed' ? String(statusChange?.error?.message || '') : undefined) : undefined;
    const statusTimestamp = statusChange?.timestamp ? String(statusChange.timestamp) : new Date().toISOString();
    let messageEvent: NormalizedWebhookEvent | null = null;
    for (const change of changes) {
      const value = change?.value || {};
      const messages = Array.isArray(value.messages) ? value.messages : [];
      const statusPayloads = Array.isArray(value.statuses) ? value.statuses : [];
      for (const statusPayload of statusPayloads) {
        messageEvent = {
          provider: 'meta',
          event: toEventType(statusPayload?.status),
          connectionId: input.connectionId,
          conversationId: String(value?.metadata?.phone_number_id || ''),
          messageId: String(statusPayload?.id || ''),
          providerMessageId: String(statusPayload?.id || ''),
          fromJid: String(statusPayload?.recipient || ''),
          toJid: String(value?.metadata?.phone_number_id || ''),
          fromMe: false,
          text: undefined,
          type: 'status',
          timestamp: String(statusPayload?.timestamp || statusTimestamp),
          status: statusPayload?.status,
          error: statusPayload?.status === 'failed' ? String(statusPayload?.error?.message || '') : undefined,
          raw: statusPayload,
        };
        break;
      }
      if (messageEvent) break;
      for (const message of messages) {
        messageEvent = {
          provider: 'meta',
          event: 'received',
          connectionId: input.connectionId,
          conversationId: String(value?.metadata?.phone_number_id || ''),
          messageId: String(message?.id || ''),
          providerMessageId: String(message?.id || ''),
          fromJid: String(message?.from || ''),
          toJid: String(value?.metadata?.phone_number_id || ''),
          fromMe: Boolean(message?.from_me),
          text: String(message?.text?.body || message?.body || ''),
          type: String(message?.type || 'text'),
          timestamp: String(message?.timestamp || new Date().toISOString()),
          status: 'received',
          raw: message,
        };
        break;
      }
    }
    if (!messageEvent) {
      return null;
    }
    if (statusType) {
      return messageEvent;
    }
    return messageEvent;
  }

  async createConnection(input: any): Promise<MessagingConnection> {
    return {
      id: String(input?.phone || input?.phoneNumber || 'meta'),
      tenantId: String(input?.tenantId || ''),
      unitId: input?.unitId,
      departmentId: input?.departmentId,
      provider: 'meta',
      phone: String(input?.phone || ''),
      status: 'disconnected',
      lastActivityAt: new Date().toISOString(),
    };
  }

  async getConnectionStatus(connectionId: string): Promise<MessagingConnection | null> {
    return null;
  }

  async getConnectionQrCode(connectionId: string): Promise<QrCode | null> {
    return null;
  }

  async disconnectConnection(connectionId: string): Promise<{ ok: boolean }> {
    return { ok: false };
  }
}