# Reuse Map

The goal is to evolve the existing Woomed/Consultio platform without reinventing the wheel. The following components and schemas will be reused and extended:

## Schemas & Database
- **`tenants`**: Will act as the core of the multi-tenant architecture. Will be extended or linked to a new `tenant_specialties` table to manage the Specialty Engine.
- **`patients`**: Will serve as the central hub for the Patient 360 view. We will add relationships to timelines, consent tracking, and specialty-specific clinical data rather than creating new patient tables.
- **`doctors`**: Will be extended to support multiple specialties via a many-to-many relationship (`professional_specialties`).
- **`appointments`**: Remains the core scheduling table. We will layer the Timeline 360 over it and tie it to specific specialty workflows.
- **`finance_transactions` & `accounts_payable`**: These will power the "Financeiro 360" and "Revenue Intelligence" modules.
- **`service_agents`**: Will be the foundation of the Agent Studio. We will add more robust `tool_permissions` and granular agent types (Clinical Copilot, Recall Agent).
- **`marketing_campaigns`**: Will be extended with advanced attribution metrics (CPL, CAC, ROAS).
- **`patient_documents` & `medical_templates`**: Will be expanded into the robust Form Builder and Template Engine.
- **WhatsApp Integration**: The `whatsapp_connections` and messages tables will remain the communication backbone.

## Frontend Components
- **`App.tsx` & Routing Logic**: The lazy-loaded module architecture will be extended with the dynamic feature flag system (`visible = tenantHasFeature && ...`).
- **Layouts (`Sidebar.tsx`, `Header.tsx`)**: Will be made dynamic based on the Specialty Engine configuration.
- **Base UI**: Toast, modals, tables, and input components will be aggressively reused to maintain the current clean UX.
- **`useAppState` & `useClinicData`**: Will be extended to fetch and hydrate specialty-specific context and configurations on bootstrap.

## Backend Services
- **Auth & Middleware**: Existing tenant isolation and JWT logic will be reused.
- **Multi-LLM Abstraction**: The `llmProviderConfigs` structure will be utilized for the new Clinical Copilot and Analytics AI agents.
- **Scheduler**: The background jobs implementation will be extended to handle the Recall Engine, Opportunity Engine, and Automations.

## What NOT to Recreate
- Do not build a new authentication system.
- Do not build a separate CRM module; evolve the existing CRM/Pipeline logic.
- Do not build a separate finance module.
- Do not build a parallel patient registration system.
