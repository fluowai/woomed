import { loadData, saveData } from '../../../data';
import { normalizeWhatsAppNumber } from '../../../whatsapp-utils';
import { WhatsAppConnection, WhatsAppMessage } from '../../../../src/types';
import {
  MessagingProvider,
  MessagingProviderKind,
  NormalizedWebhookEvent,
  SendMessageInput,
  SendResult,
} from '../contracts';
import { LegacyWhatsmeowProvider } from '../providers/legacy/whatsappmeow-provider';
import { MetaCloudProvider } from '../providers/meta/cloud-provider';
import { WahaProvider } from '../providers/waha/waha-provider';

const IDEMPOTENCY_WINDOW_MS = 24 * 60 * 60 * 1000;

const providerRegistry: Record<MessagingProviderKind, MessagingProvider> = {
  waha: new WahaProvider(),
  meta: new MetaCloudProvider(),
  legacy_whatsmeow: new LegacyWhatsmeowProvider(),
};

const idempotencyCache = new Map<string, number>();

export function normalizeProviderKind(raw?: string | null): MessagingProviderKind {
  const value = String(raw || '').toLowerCase();
  if (value === 'waha') return 'waha';
  if (value === 'meta' || value === 'meta_cloud' || value === 'cloud') return 'meta';
  return 'legacy_whatsmeow';
}

export function resolveMessagingProvider(kind?: string | null): MessagingProvider | null {
  return providerRegistry[normalizeProviderKind(kind)] || null;
}

function hashKey(value: string): string {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16);
}

function buildIdempotencyKey(input: SendMessageInput): string {
  const stable = [
    input.tenantId,
    input.connectionId || '',
    input.to || '',
    input.text || '',
    input.media?.url || '',
    input.media?.fileName || '',
  ].join('|');
  return `${input.tenantId}:${hashKey(stable)}`;
}

export interface ResolveConnectionInput {
  tenantId: string;
  connectionId?: string;
  conversationId?: string;
  phone?: string;
}

export interface ResolvedConnection {
  connection: WhatsAppConnection;
  provider: MessagingProvider;
}

export class MessagingService {
  resolveProvider(kind?: string | null): MessagingProvider | null {
    return resolveMessagingProvider(kind);
  }

  async resolveConnection(input: ResolveConnectionInput): Promise<ResolvedConnection | null> {
    const data = await loadData(input.tenantId);
    const connections = (data.whatsappConnections || []).filter(
      (conn) => !(conn as any).tenantId || (conn as any).tenantId === input.tenantId,
    );
    let connection: WhatsAppConnection | undefined;
    if (input.connectionId) {
      connection = connections.find((conn) => conn.id === input.connectionId);
    }
    if (!connection && input.phone) {
      const normalized = normalizeWhatsAppNumber(input.phone);
      connection = connections.find(
        (conn) => conn.normalizedPhone === normalized || conn.phoneNumber === input.phone,
      );
    }
    if (!connection) {
      connection =
        connections.find((conn) => conn.status === 'connected') || connections[0];
    }
    if (!connection) return null;
    const provider = resolveMessagingProvider((connection as any).provider);
    if (!provider) return null;
    return { connection, provider };
  }

  async send(input: SendMessageInput, options?: { record?: boolean; idempotent?: boolean }): Promise<SendResult> {
    if (!input.to) {
      return { ok: false, status: 'failed', accepted: false, error: 'Destinatario obrigatorio para envio.' };
    }
    const useIdempotency = options?.idempotent !== false;
    const idempotencyKey = buildIdempotencyKey(input);
    const now = Date.now();
    const lastSentAt = useIdempotency ? idempotencyCache.get(idempotencyKey) || 0 : 0;
    if (useIdempotency) idempotencyCache.set(idempotencyKey, now);
    if (useIdempotency && lastSentAt && now - lastSentAt < IDEMPOTENCY_WINDOW_MS) {
      return {
        ok: true,
        status: 'accepted',
        accepted: true,
        providerMessageId: `idempotent:${idempotencyKey}`,
        error: 'Envio duplicado suprimido pela idempotencia.',
      };
    }

    const resolved = await this.resolveConnection({
      tenantId: input.tenantId,
      connectionId: input.connectionId,
      conversationId: input.conversationId,
      phone: input.to,
    });
    if (!resolved) {
      return { ok: false, status: 'failed', accepted: false, error: 'Nenhuma conexao de mensageria disponivel para o tenant.' };
    }

    const effective: SendMessageInput = {
      ...input,
      connectionId: input.connectionId || resolved.connection.id,
    };

    const result = effective.media
      ? await resolved.provider.sendMedia({ ...effective, media: effective.media })
      : await resolved.provider.sendText(effective);

    if (result.accepted) {
      if (options?.record !== false) {
        await this.recordOutbound(effective, resolved.connection, result);
      }
    } else if (useIdempotency) {
      idempotencyCache.delete(idempotencyKey);
    }
    return result;
  }

  async receiveWebhook(
    kind: string | null | undefined,
    input: { connectionId?: string; raw: unknown },
  ): Promise<NormalizedWebhookEvent | null> {
    const provider = resolveMessagingProvider(kind);
    if (!provider) return null;
    return provider.receiveWebhook(input);
  }

  private async recordOutbound(
    input: SendMessageInput,
    connection: WhatsAppConnection,
    result: SendResult,
  ): Promise<void> {
    try {
      const data = await loadData(input.tenantId);
      const messages = (data.whatsappMessages || []) as WhatsAppMessage[];
      const messageId = result.providerMessageId || `local-${Date.now()}`;
      const alreadyRecorded = messages.some(
        (message) => message.messageId === messageId && message.connectionId === connection.id,
      );
      if (alreadyRecorded) return;
      const mediaType = input.media?.mimeType || '';
      const type: WhatsAppMessage['type'] = input.media
        ? mediaType.startsWith('image/')
          ? 'image'
          : mediaType.startsWith('audio/')
            ? 'audio'
            : mediaType.startsWith('video/')
              ? 'video'
              : 'document'
        : 'text';
      messages.push({
        id: `msg-out-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        connectionId: connection.id,
        conversationId: input.conversationId || '',
        messageId,
        fromMe: true,
        senderJid: connection.deviceJid || '',
        senderDisplayName: 'Woomed',
        body: input.text || '',
        type,
        mediaUrl: input.media?.url,
        mediaMimeType: input.media?.mimeType,
        mediaFileName: input.media?.fileName,
        timestamp: new Date().toISOString(),
        status: 'sent',
      });
      data.whatsappMessages = messages;
      await saveData(data);
    } catch (error: any) {
      console.warn('[Messaging] Falha ao registrar mensagem de saida:', error?.message || error);
    }
  }
}

export const messagingService = new MessagingService();