# Current Architecture

## Stack Overview
- **Frontend**: React + TypeScript + Vite + Tailwind CSS + Lucide Icons.
- **Backend**: Node.js + Express.
- **ORM & Database**: Drizzle ORM + PostgreSQL (Supabase).
- **Architecture Pattern**: Monolithic SaaS API with React SPA frontend.
- **Multi-tenant Mechanism**: Logical isolation via `tenant_id` column in all tenant-specific tables.

## Data Models (Schemas)
The current schema (`server/schema.ts`) includes:
- **Core Entities**: `tenants`, `patients`, `doctors`, `appointments`.
- **Financial**: `finance_transactions`, `accounts_payable`, `payment_gateway_configs`.
- **CRM & Marketing**: `marketing_campaigns`, `waiting_list`, `referral_records`.
- **Operations & Stock**: `inventory_items`, `service_prices`.
- **Clinical & Records**: `patient_documents`, `medical_templates`, `tiss_guides`.
- **AI & Messaging**: `service_agents`, `llm_provider_configs`, `neural_knowledge`, `whatsapp_connections`, `whatsapp_conversations`, `whatsapp_messages`.
- **System**: `help_tickets`, `schedule_blocks`.

## Modules & Integrations
- **WhatsApp**: Integrated via Go/Whatsmeow bridge, supporting multi-connection per tenant.
- **AI Agents**: Multi-LLM provider abstraction (OpenAI, Anthropic, Groq, Gemini) with basic agent pipeline (`service_agents`, `neural_knowledge`).
- **Scheduling**: Calendar and list views for appointments, basic conflict resolution.
- **SaaS Admin**: Super Admin dashboard to manage tenants, plans, and impersonate tenants.

## Current State Observations
The platform is currently functioning as a solid foundation for a SaaS clinic management system. It has the basic building blocks for multi-tenancy, billing/finance, patient scheduling, and WhatsApp bot integration. However, it lacks the specialized "Specialty Engine", advanced Clinical Copilot, comprehensive Treatment Plans, and dynamic feature toggles required for the Healthcare 360 vision.
