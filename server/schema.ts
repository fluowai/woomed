import { pgTable, text, timestamp, boolean, jsonb, uuid, integer, real } from 'drizzle-orm/pg-core';

export const tenants = pgTable('tenants', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').unique().notNull(),
  legalName: text('legal_name').notNull(),
  tradeName: text('trade_name').notNull(),
  status: text('status').default('active'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const patients = pgTable('patients', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  fullName: text('full_name'),
  birthDate: text('birth_date'),
  cpf: text('cpf'),
  phone: text('phone'),
  email: text('email'),
  avatarUrl: text('avatar_url'),
  address: text('address'),
  healthPlan: text('health_plan'),
  healthPlanNumber: text('health_plan_number'),
  emergencyContact: text('emergency_contact'),
  emergencyPhone: text('emergency_phone'),
  responsibleName: text('responsible_name'),
  responsibleCpf: text('responsible_cpf'),
  notes: text('notes'),
  lgpdConsent: text('lgpd_consent'),
  lgpdConsentAt: text('lgpd_consent_at'),
  lgpdConsentVersion: text('lgpd_consent_version'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const doctors = pgTable('doctors', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  name: text('name'),
  specialty: text('specialty'),
  crm: text('crm'),
  email: text('email'),
  phone: text('phone'),
  userId: text('user_id'),
  availableDays: text('available_days'),
  workingHours: text('working_hours'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const appointments = pgTable('appointments', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  doctorId: text('doctor_id'),
  patientId: text('patient_id'),
  date: text('date'),
  timeStart: text('time_start'),
  timeEnd: text('time_end'),
  patientName: text('patient_name'),
  status: text('status'),
  type: text('type'),
  isPrivate: text('is_private'),
  observations: text('observations'),
  arrival: text('arrival'),
  recordStatus: text('record_status'),
  paymentStatus: text('payment_status'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const financeTransactions = pgTable('finance_transactions', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  date: text('date'),
  description: text('description'),
  value: text('value'),
  category: text('category'),
  type: text('type'),
  status: text('status'),
  source: text('source'),
  appointmentId: text('appointment_id'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const serviceAgents = pgTable('service_agents', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  name: text('name'),
  channel: text('channel'),
  objective: text('objective'),
  tone: text('tone'),
  status: text('status'),
  escalationTo: text('escalation_to'),
  workingHours: text('working_hours'),
  rules: text('rules'),
  knowledgeBase: text('knowledge_base'),
  connectionId: text('connection_id'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const marketingCampaigns = pgTable('marketing_campaigns', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  name: text('name'),
  audience: text('audience'),
  channel: text('channel'),
  status: text('status'),
  goal: text('goal'),
  scheduledDate: text('scheduled_date'),
  budget: text('budget'),
  leads: text('leads'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const tissGuides = pgTable('tiss_guides', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  patientName: text('patient_name'),
  operator: text('operator'),
  procedure: text('procedure'),
  status: text('status'),
  value: text('value'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const inventoryItems = pgTable('inventory_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  name: text('name'),
  category: text('category'),
  quantity: text('quantity'),
  minQuantity: text('min_quantity'),
  unit: text('unit'),
  expiresAt: text('expires_at'),
  supplier: text('supplier'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const referralRecords = pgTable('referral_records', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  patientName: text('patient_name'),
  referredName: text('referred_name'),
  status: text('status'),
  reward: text('reward'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const helpTickets = pgTable('help_tickets', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  title: text('title'),
  module: text('module'),
  priority: text('priority'),
  status: text('status'),
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const servicePrices = pgTable('service_prices', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  name: text('name'),
  value: text('value'),
  category: text('category'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const patientDocuments = pgTable('patient_documents', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  patientId: text('patient_id'),
  name: text('name'),
  type: text('type'),
  url: text('url'),
  uploadedByUserId: text('uploaded_by_user_id'),
  notes: text('notes'),
  uploadedAt: text('uploaded_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const waitingList = pgTable('waiting_list', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  patientId: text('patient_id'),
  patientName: text('patient_name'),
  doctorId: text('doctor_id'),
  preferredDate: text('preferred_date'),
  preferredTime: text('preferred_time'),
  procedure: text('procedure'),
  status: text('status'),
  notifiedAt: text('notified_at'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const scheduleBlocks = pgTable('schedule_blocks', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  doctorId: text('doctor_id'),
  date: text('date'),
  startTime: text('start_time'),
  endTime: text('end_time'),
  type: text('type'),
  reason: text('reason'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const medicalTemplates = pgTable('medical_templates', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  name: text('name'),
  specialty: text('specialty'),
  templateType: text('template_type'),
  content: text('content'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const accountsPayable = pgTable('accounts_payable', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  description: text('description'),
  value: text('value'),
  category: text('category'),
  dueDate: text('due_date'),
  status: text('status'),
  paidAt: text('paid_at'),
  recurring: text('recurring'),
  recurrenceInterval: text('recurrence_interval'),
  supplier: text('supplier'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const paymentGatewayConfigs = pgTable('payment_gateway_configs', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  provider: text('provider'),
  enabled: text('enabled'),
  apiKeyEncrypted: text('api_key_encrypted'),
  webhookSecretEncrypted: text('webhook_secret_encrypted'),
  pixKey: text('pix_key'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const llmProviderConfigs = pgTable('llm_provider_configs', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  name: text('name'),
  provider: text('provider'),
  model: text('model'),
  apiKeyMasked: text('api_key_masked'),
  endpoint: text('endpoint'),
  temperature: text('temperature'),
  maxTokens: text('max_tokens'),
  isDefault: text('is_default'),
  isActive: text('is_active'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const referenceMaterials = pgTable('reference_materials', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  title: text('title'),
  category: text('category'),
  url: text('url'),
  summary: text('summary'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const neuralKnowledge = pgTable('neural_knowledge', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  title: text('title'),
  category: text('category'),
  content: text('content'),
  sourceType: text('source_type'),
  sourceUrl: text('source_url'),
  targetAgentIds: text('target_agent_ids'),
  tags: text('tags'),
  status: text('status'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const whatsappConnections = pgTable('whatsapp_connections', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  name: text('name'),
  phoneNumber: text('phone_number'),
  normalizedPhone: text('normalized_phone'),
  provider: text('provider'),
  status: text('status'),
  deviceJid: text('device_jid'),
  profileImageUrl: text('profile_image_url'),
  qrCode: text('qr_code'),
  error: text('error'),
  lastSyncAt: text('last_sync_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const whatsappConversations = pgTable('whatsapp_conversations', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  connectionId: text('connection_id'),
  jid: text('jid'),
  kind: text('kind'),
  phone: text('phone'),
  pushName: text('push_name'),
  groupName: text('group_name'),
  profileImageUrl: text('profile_image_url'),
  lastMessagePreview: text('last_message_preview'),
  unreadCount: text('unread_count'),
  leadName: text('lead_name'),
  participants: text('participants'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const whatsappMessages = pgTable('whatsapp_messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  connectionId: text('connection_id'),
  conversationId: text('conversation_id'),
  messageId: text('message_id'),
  fromMe: text('from_me'),
  senderJid: text('sender_jid'),
  senderPhone: text('sender_phone'),
  senderDisplayName: text('sender_display_name'),
  body: text('body'),
  type: text('type'),
  mediaUrl: text('media_url'),
  mediaMimeType: text('media_mime_type'),
  mediaFileName: text('media_file_name'),
  mediaSize: text('media_size'),
  status: text('status'),
  timestamp: text('timestamp'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// --- Phase 1: Specialty Engine ---

export const specialties = pgTable('specialties', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(), // e.g. "odontology", "nutrition"
  title: text('title').notNull(),        // e.g. "Odontologia", "Nutrição"
  description: text('description'),
  active: boolean('active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const tenantSpecialties = pgTable('tenant_specialties', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id, { onDelete: 'cascade' }),
  specialtyId: uuid('specialty_id').references(() => specialties.id, { onDelete: 'cascade' }),
  active: boolean('active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const specialtyFeatures = pgTable('specialty_features', {
  id: uuid('id').defaultRandom().primaryKey(),
  specialtyId: uuid('specialty_id').references(() => specialties.id, { onDelete: 'cascade' }),
  featureKey: text('feature_key').notNull(), // e.g. "odontogram", "meal_plans"
  description: text('description'),
  active: boolean('active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});
// --- Phase 2: Treatment Plans ---
export const treatmentPlans = pgTable('treatment_plans', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id, { onDelete: 'cascade' }),
  patientId: uuid('patient_id').references(() => patients.id, { onDelete: 'cascade' }),
  doctorId: uuid('doctor_id').references(() => doctors.id, { onDelete: 'cascade' }),
  status: text('status').default('draft'),
  workflowPhase: text('workflow_phase').default('draft'), // rascunho, revisao, apresentado, aceite, planejamento_financeiro, execucao, conclusao
  totalValue: real('total_value').default(0),
  currency: text('currency').default('BRL'),
  conditions: jsonb('conditions').default('[]'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const treatmentPlanItems = pgTable('treatment_plan_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  planId: uuid('plan_id').references(() => treatmentPlans.id, { onDelete: 'cascade' }),
  procedure: text('procedure').notNull(),
  description: text('description'),
  value: real('value').default(0),
  quantity: integer('quantity').default(1),
  unit: text('unit').default('session'),
  status: text('status').default('pending'), // rascunho, apresentado, aceite, em_execucao, concluido
  scheduledDate: timestamp('scheduled_date'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});
// --- Phase 3: AI Tool Permissions ---
export const aiToolPermissions = pgTable('ai_tool_permissions', {
  id: uuid('id').defaultRandom().primaryKey(),
  agentId: uuid('agent_id').references(() => serviceAgents.id, { onDelete: 'cascade' }),
  toolName: text('tool_name').notNull(),
  granted: boolean('granted').default(false),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// --- Phase 5: Dental / Priority Specialties ---
export const odontograms = pgTable('odontograms', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id, { onDelete: 'cascade' }),
  patientId: uuid('patient_id').references(() => patients.id, { onDelete: 'cascade' }),
  data: jsonb('data').default('{}'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});
// --- Phase 6: Additional Specialties ---
export const medicalRecordsSpecialties = pgTable('medical_records_specialties', {
  id: uuid('id').defaultRandom().primaryKey(),
  patientId: uuid('patient_id').references(() => patients.id, { onDelete: 'cascade' }),
  type: text('type').notNull(), // 'derma', 'gineco', 'oftalmo'
  data: jsonb('data').default('{}'),
  createdAt: timestamp('created_at').defaultNow(),
});

// --- Phase 7: Enterprise ---
export const clinicUnits = pgTable('clinic_units', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').references(() => tenants.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  address: text('address'),
  createdAt: timestamp('created_at').defaultNow(),
});
