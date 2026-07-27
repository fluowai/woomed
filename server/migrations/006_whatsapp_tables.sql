CREATE TABLE IF NOT EXISTS whatsapp_connections (
  id TEXT PRIMARY KEY,
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone_number TEXT,
  normalized_phone TEXT,
  provider TEXT NOT NULL DEFAULT 'whatsmeow',
  status TEXT NOT NULL DEFAULT 'disconnected',
  device_jid TEXT,
  profile_image_url TEXT,
  qr_code TEXT,
  error TEXT,
  last_sync_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_conversations (
  id TEXT PRIMARY KEY,
  connection_id TEXT REFERENCES whatsapp_connections(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  jid TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'individual',
  phone TEXT,
  push_name TEXT,
  group_name TEXT,
  profile_image_url TEXT,
  last_message_preview TEXT,
  unread_count INTEGER DEFAULT 0,
  lead_name TEXT,
  participants JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_messages (
  id TEXT PRIMARY KEY,
  connection_id TEXT REFERENCES whatsapp_connections(id) ON DELETE CASCADE,
  conversation_id TEXT REFERENCES whatsapp_conversations(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL,
  from_me BOOLEAN DEFAULT FALSE,
  sender_jid TEXT,
  sender_phone TEXT,
  sender_display_name TEXT,
  body TEXT,
  type TEXT DEFAULT 'text',
  media_url TEXT,
  media_mime_type TEXT,
  media_file_name TEXT,
  media_size BIGINT,
  status TEXT DEFAULT 'received',
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indices para performance nas queries do chat
CREATE INDEX IF NOT EXISTS idx_whatsapp_conversations_connection_id ON whatsapp_conversations(connection_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_conversation_id ON whatsapp_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_timestamp ON whatsapp_messages(timestamp);
