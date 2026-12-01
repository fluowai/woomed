export type MessagingProviderKind = 'waha' | 'meta' | 'legacy_whatsmeow';

export interface CreateConnectionInput {
  tenantId: string;
  unitId?: string;
  departmentId?: string;
  provider: MessagingProviderKind;
  phone?: string;
  label?: string;
  webhookUrl?: string;
}

export type MessagingConnectionStatusValue =
  | 'disconnected'
  | 'initializing'
  | 'awaiting_qr'
  | 'connected'
  | 'reconnecting'
  | 'failed'
  | 'suspended';

export interface MessagingConnection {
  id: string;
  tenantId: string;
  unitId?: string;
  departmentId?: string;
  provider: MessagingProviderKind;
  providerSessionId?: string;
  phone: string;
  status: MessagingConnectionStatusValue;
  qrCode?: string;
  lastError?: string;
  lastActivityAt?: string;
}

export interface QrCode {
  connectionId: string;
  code: string;
  expiresAt?: string;
}

export interface SendMediaInput {
  url?: string;
  base64?: string;
  mimeType?: string;
  fileName?: string;
  durationSeconds?: number;
}

export interface SendMessageInput {
  tenantId: string;
  connectionId?: string;
  conversationId?: string;
  unitId?: string;
  departmentId?: string;
  to: string;
  text?: string;
  media?: SendMediaInput;
}

export type OutboundSendStatus = 'accepted' | 'sent' | 'failed';

export interface SendResult {
  ok: boolean;
  status: OutboundSendStatus;
  providerMessageId?: string;
  error?: string;
  accepted: boolean;
}

export type NormalizedMessageEventType = 'received' | 'sent' | 'delivered' | 'read' | 'failed';

export interface NormalizedWebhookEvent {
  provider: MessagingProviderKind;
  event: NormalizedMessageEventType;
  connectionId?: string;
  conversationId?: string;
  messageId?: string;
  providerMessageId?: string;
  fromJid?: string;
  toJid?: string;
  fromMe?: boolean;
  text?: string;
  type?: string;
  timestamp?: string;
  status?: string;
  error?: string;
  raw: unknown;
}

export interface ProviderCapabilities {
  sendText: boolean;
  sendMedia: boolean;
  receiveWebhook: boolean;
  manageConnections: boolean;
  statusEvents: boolean;
}

export interface MessagingProvider {
  readonly kind: MessagingProviderKind;
  readonly name: string;
  getCapabilities(): ProviderCapabilities;
  createConnection(input: CreateConnectionInput): Promise<MessagingConnection>;
  getConnectionStatus(connectionId: string): Promise<MessagingConnection | null>;
  getConnectionQrCode(connectionId: string): Promise<QrCode | null>;
  disconnectConnection(connectionId: string): Promise<{ ok: boolean }>;
  sendText(input: SendMessageInput): Promise<SendResult>;
  sendMedia(input: SendMessageInput & { media: SendMediaInput }): Promise<SendResult>;
  receiveWebhook(input: { connectionId?: string; raw: unknown }): Promise<NormalizedWebhookEvent | null>;
}