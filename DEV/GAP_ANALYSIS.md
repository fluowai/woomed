# Gap Analysis

This document identifies the gaps between the current Woomed architecture and the requested **Woomed Healthcare 360** multi-specialty platform.

## 1. Specialty Engine & Feature Flags
- **Current**: Features are mostly monolithic or loosely gated by basic SaaS plans.
- **Gap**: Missing a robust "Specialty Engine" (`specialties`, `tenant_specialties`, `specialty_features`, `specialty_permissions`). The frontend lacks dynamic menu and route resolution based on activated specialties (e.g., Dentistry vs. Nutrition).
- **Gap**: Missing intelligent onboarding to configure the tenant based on the clinic's profile.

## 2. Patient 360 & Timeline
- **Current**: Patient view is a standard CRUD form with a basic list of records.
- **Gap**: Missing the comprehensive "Patient 360" dashboard (Header with quick stats, tabs for Timeline, Clinical, Finance, CRM, etc.).
- **Gap**: Missing a unified event timeline (Timeline 360) aggregating WhatsApp, appointments, treatments, and payments into a single view.

## 3. Treatment Plans & Budgets (Orçamentos)
- **Current**: Not explicitly modeled. Procedures are somewhat tied to appointments or basic prices.
- **Gap**: Missing the entire `TreatmentPlan`, `TreatmentPlanItem`, `TreatmentAcceptance` domain. Needs workflow (Draft -> Presented -> Accepted -> Financial -> Execution).

## 4. CRM, Attribution & Opportunity Engine
- **Current**: Basic `marketing_campaigns` and some SDR pipeline concepts.
- **Gap**: The CRM needs a formalized customizable pipeline (`Opportunity`, `Revenue`, `Source`).
- **Gap**: Missing strict marketing attribution tracking (UTMs, ROAS, CAC).
- **Gap**: Missing the "Opportunity Engine" (e.g., detecting patients without return visits, abandoned budgets).
- **Gap**: Missing the "Waitlist" (Lista de Espera Inteligente) auto-fill mechanism.

## 5. Recall Engine & Automations
- **Current**: Background scheduler exists, but lacks business logic for complex recalls.
- **Gap**: Missing a rule-based Recall Engine (e.g., "180 days post-treatment").
- **Gap**: Missing the Automation Builder UI and execution logic for triggers and actions.

## 6. Agent Studio & Clinical Copilot
- **Current**: `service_agents` exist for reception and basic chatbot functionality.
- **Gap**: Missing granular Tool Permissions (`appointment.read`, `clinical.write`).
- **Gap**: Missing the Agent Sandbox (debug view).
- **Gap**: Missing the "Clinical Copilot" (AI assisting with SOAP, anamnesis, requiring human review).

## 7. Forms, Templates & Documents
- **Current**: Basic `medical_templates` and `patient_documents`.
- **Gap**: Missing a generic Form Builder (drag-and-drop or configurable schema) for anamnesis and specialty forms.
- **Gap**: Missing a robust Template Engine with variable interpolation.
- **Gap**: Patient Portal / Telemedicine features are highly basic or missing.

## 8. Specialty Modules
- **Current**: Generic medical records.
- **Gap**: **Odontology**: Missing Odontogram, Periodontogram, Orthodontics, Lab tracking.
- **Gap**: **Nutrition**: Missing Anthropometry, Meal Plans, Patient Diary.
- **Gap**: **Physiotherapy**: Missing Functional Assessment, Body Map, Exercise Library.
- **Gap**: Other specialties (Aesthetics, Derma, Gynecology, Pediatrics, Ophthalmology, Psychology) lack specific data models and UIs.

## 9. Advanced Operations (Enterprise)
- **Current**: Single unit per tenant.
- **Gap**: Multi-unit support within a single tenant.
- **Gap**: Advanced professional commission/revenue splits (`Repasses`).
- **Gap**: NFS-e integrations, Revenue Intelligence dashboards, and Clinical Audit logging.
