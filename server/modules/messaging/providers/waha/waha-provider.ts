import { MessagingProvider, SendMessageInput, SendResult, NormalizedWebhookEvent, ProviderCapabilities, QrCode, MessagingConnection } from '../../contracts';

interface WahaSendResponse {
  id?: string;
  messageId?: string;
  error?: string;
}

const WAHA_BASE_URL = process.env.WAHA_API_URL || process.env.WAHA_BASE_URL || 'http://localhost:3000';

function wahaSessionId(connectionId?: string): string {
  return String(connectionId || process.env.WAHA_DEFAULT_SESSION || 'default');
}

function toEventType(value: unknown): NormalizedWebhookEvent['event'] {
  const raw = String(value ?? '').toLowerCase();
  if (raw === 'delivered') return 'delivered';
  if (raw === 'read') return 'read';
  if (raw === 'failed') return 'failed';
  if (raw === 'sent' || raw === 'accepted') return 'sent';
  return 'received';
}

export class WahaProvider implements MessagingProvider {
  readonly kind = 'waha' as const;
  readonly name = 'WAHA WhatsApp Engine';

  getCapabilities(): ProviderCapabilities {
    return { sendText: true, sendMedia: true, receiveWebhook: true, manageConnections: true, statusEvents: true };
  }

  private sessionEndpoint(path: string) {
    return `${WAHA_BASE_URL}/sessions/${encodeURIComponent(wahaSessionId())}${path}`;
  }

  async sendText(input: SendMessageInput): Promise<SendResult> {
    try {
      const res = await fetch(this.sessionEndpoint('/messages'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId: input.to, text: input.text || '' }),
      });
      const body = (await res.json().catch(() => ({}))) as WahaSendResponse;
      if (!res.ok) {
        return { ok: false, status: 'failed', accepted: false, error: body?.error || `WAHA error ${res.status}` };
      }
      const providerMessageId = body?.messageId || body?.id;
      return { ok: true, status: 'accepted', providerMessageId, accepted: true };
    } catch (error: any) {
      return { ok: false, status: 'failed', accepted: false, error: error?.message || 'Falha WAHA' };
    }
  }

  async sendMedia(input: SendMessageInput & { media: any }): Promise<SendResult> {
    try {
      const res = await fetch(this.sessionEndpoint('/messages'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId: input.to,
          text: input.text || '',
          media: { url: input.media?.url, mimetype: input.media?.mimeType, fileName: input.media?.fileName },
        }),
      });
      const body = (await res.json().catch(() => ({}))) as WahaSendResponse;
      if (!res.ok) {
        return { ok: false, status: 'failed', accepted: false, error: body?.error || `WAHA error ${res.status}` };
      }
      const providerMessageId = body?.messageId || body?.id;
      return { ok: true, status: 'accepted', providerMessageId, accepted: true };
    } catch (error: any) {
      return { ok: false, status: 'failed', accepted: false, error: error?.message || 'Falha WAHA (midia)' };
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
      provider: 'waha',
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
      id: String(input?.phone || input?.phoneNumber || 'waha'),
      tenantId: String(input?.tenantId || ''),
      unitId: input?.unitId,
      departmentId: input?.departmentId,
      provider: 'waha',
      phone: String(input?.phone || ''),
      status: 'disconnected',
      lastActivityAt: new Date().toISOString(),
    };
  }

  async getConnectionStatus(connectionId: string): Promise<MessagingConnection | null> {
    try {
      const res = await fetch(`${this.sessionEndpoint('')}`);
      if (!res.ok) return null;
      const body = await res.json().catch(() => ({}));
      return {
        id: connectionId,
        tenantId: '',
        provider: 'waha',
        phone: connectionId,
        status: (body?.status as any) || 'disconnected',
        lastActivityAt: new Date().toISOString(),
      };
    } catch {
      return null;
    }
  }

  async getConnectionQrCode(connectionId: string): Promise<QrCode | null> {
    try {
      const res = await fetch(this.sessionEndpoint('/qr'));
      if (!res.ok) return null;
      const body = await res.json().catch(() => ({}));
      const code = String(body?.qrCode || body?.data?.qrCode || body?.qr || body?.code || '');
      return { connectionId, code, expiresAt: body?.expiresAt ? String(body.expiresAt) : undefined };
    } catch {
      return null;
    }
  }

  async disconnectConnection(connectionId: string): Promise<{ ok: boolean }> {
    try {
      const res = await fetch(this.sessionEndpoint(`/sessions/${encodeURIComponent(wahaSessionId(connectionId))}/end`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      return { ok: res.ok };
    } catch {
      return { ok: false };
    }
  }
}