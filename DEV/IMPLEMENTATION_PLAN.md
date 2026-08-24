# Implementation Plan

Based on the prompt and the gap analysis, the implementation will be executed in the following sequential phases. A phase is only considered complete when the DB schema, API, UI, tenant isolation, tests, and documentation are all implemented.

## Phase 0 — Audit (Completed)
- Mapped current architecture (`CURRENT_ARCHITECTURE.md`).
- Established reuse strategy (`REUSE_MAP.md`).
- Identified missing capabilities (`GAP_ANALYSIS.md`).
- Documented implementation roadmap (This document).

## Phase 1 — Foundation
**Goal**: Establish the structural core for multi-specialty support.
1. **Specialty Engine & Feature Flags**: 
   - Schemas: `specialties`, `tenant_specialties`, `specialty_features`.
   - Backend: Feature flag middleware and context provider.
   - Frontend: Dynamic menu rendering based on tenant configurations.
   - Intelligent Onboarding update.
2. **Form Builder & Template Engine**:
   - Schemas for dynamic forms and enhanced templates.
   - UI for building forms (anamnesis, custom questionnaires).
3. **Patient 360 & Timeline 360**:
   - Redesign the patient detail view into a "360 Dashboard".
   - Backend service to aggregate timeline events (appointments, CRM, payments, WhatsApp).

## Phase 2 — Growth Engine
**Goal**: Boost clinic revenue and patient retention.
1. **Healthcare CRM**: Formalize customizable pipelines and integrate with Marketing Attribution tracking.
2. **Treatment Plans (Orçamentos)**: Create schemas and UI for multi-step treatment plans, versions, and patient acceptance tracking.
3. **Recall Engine**: Implement rule-based recall triggers via the existing background scheduler.
4. **Opportunity Engine & Waitlist**: Logic to detect abandoned budgets/patients and a smart waitlist for cancellations.
5. **Revenue Intelligence**: Advanced financial dashboards (CAC, ROAS, pipeline value).

## Phase 3 — AI & Automation
**Goal**: Expand the Woomed Agent ecosystem.
1. **Agent Studio Evolution**: Visual wizard for agent creation, Sandbox/Debug panel.
2. **Agent Builder AI**: Prompt-based wizard to generate agents ("Create a receptionist for my dental clinic").
3. **Tool Permissions**: Granular RBAC for AI tools (separating clinical from administrative access).
4. **Clinical Copilot**: AI-assisted drafting of SOAP and clinical notes, strictly enforcing human review before saving.
5. **Automation Builder**: UI to define triggers and actions.

## Phase 4 — Patient Experience
**Goal**: Improve patient engagement.
1. **Patient Portal (PWA)**: Secure portal for patients to view appointments, documents, and payments.
2. **Telemedicine**: Decoupled architecture for online consultation rooms.
3. **Central de Documentos**: Digital signatures, consent forms, and document versioning.
4. **Online Scheduling & Check-in**: Streamlined reception flows.

## Phase 5 — Priority Specialties
**Goal**: Implement deep, vertical modules for specific markets.
1. **Woomed Dental**: Odontogram, Periodontogram, Orthodontics, Lab/Prosthetics tracking.
2. **Woomed Estética**: Facial/Body maps, session packages, before/after galleries.
3. **Woomed Nutri**: Anthropometry, Meal Plans, Patient diary.
4. **Woomed Fisio**: Functional assessments, interactive Body Map, exercise programs.

## Phase 6 — Additional Specialties
**Goal**: Broaden the platform's reach.
1. Clínica Médica (Enhanced templates).
2. Psicologia/Psiquiatria (Strict privacy scales/forms).
3. Dermatologia/Tricologia.
4. Ginecologia/Obstetrícia.
5. Pediatria (Growth charts).
6. Oftalmologia.

## Phase 7 — Enterprise
**Goal**: Advanced operations for larger clinics.
1. **Multi-unit Architecture**: Refactor queries and UI to support multiple units under one tenant.
2. **Professional Commissions (Repasses)**: Rules engine for revenue splitting.
3. **NFS-e Integration**: Decoupled invoice provider layer.
4. **Advanced Observability & Webhooks**: Centralized webhook delivery system and AI cost tracking dashboards.

---
**Next Step**: Initiate **Phase 1** by implementing the Specialty Engine schemas and dynamic menu logic.
