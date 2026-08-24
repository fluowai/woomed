-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_appointments_tenant_date ON appointments(tenant_id, date);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date ON appointments(doctor_id, date);
CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(patient_id);
CREATE INDEX IF NOT EXISTS idx_patients_tenant ON patients(tenant_id);
CREATE INDEX IF NOT EXISTS idx_patients_email ON patients(email);
CREATE INDEX IF NOT EXISTS idx_medical_records_patient ON medical_records(patient_id);
CREATE INDEX IF NOT EXISTS idx_medical_records_tenant ON medical_records(tenant_id);
CREATE INDEX IF NOT EXISTS idx_transactions_tenant ON transactions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_tenant ON whatsapp_messages(tenant_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_created_at ON whatsapp_messages(created_at);
CREATE INDEX IF NOT EXISTS idx_agents_tenant ON agents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_agents_channel ON agents(channel);
CREATE INDEX IF NOT EXISTS idx_crm_customers_tenant ON crm_customers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_crm_customers_email ON crm_customers(email);
CREATE INDEX IF NOT EXISTS idx_users_tenant ON users(tenant_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_sessions_tenant ON sessions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_token_blacklist_token ON token_blacklist(token);
CREATE INDEX IF NOT EXISTS idx_token_blacklist_expires_at ON token_blacklist(expires_at);

-- Add foreign key indexes
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_fk ON appointments(doctor_id);
CREATE INDEX IF NOT EXISTS idx_appointments_patient_fk ON appointments(patient_id);
CREATE INDEX IF NOT EXISTS idx_medical_records_patient_fk ON medical_records(patient_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_tenant_fk ON whatsapp_messages(tenant_id);
CREATE INDEX IF NOT EXISTS idx_agents_tenant_fk ON agents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_crm_customers_tenant_fk ON crm_customers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_users_tenant_fk ON users(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sessions_tenant_fk ON sessions(tenant_id);
