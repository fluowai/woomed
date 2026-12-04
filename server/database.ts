import { Pool, QueryResult } from "pg";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";
import { seedUsers } from "./seed";

const DATABASE_URL = process.env.DATABASE_URL || "";

let pool: Pool | null = null;

const CORE_SCHEMA_SQL = `
  CREATE EXTENSION IF NOT EXISTS pgcrypto;

  CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    legal_name TEXT NOT NULL,
    trade_name TEXT NOT NULL,
    document TEXT,
    owner_email TEXT,
    phone TEXT,
    status TEXT DEFAULT 'active',
    plan_id TEXT,
    timezone TEXT DEFAULT 'America/Sao_Paulo',
    locale TEXT DEFAULT 'pt-BR',
    settings JSONB DEFAULT '{}',
    asaas_customer_id TEXT,
    asaas_subscription_id TEXT,
    trial_ends_at TIMESTAMPTZ,
    suspended_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id),
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'reception',
    specialty TEXT,
    mfa_secret TEXT,
    mfa_enabled BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
  );

  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS document TEXT;
  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS owner_email TEXT;
  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS phone TEXT;
  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS plan_id TEXT;
  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'America/Sao_Paulo';
  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS locale TEXT DEFAULT 'pt-BR';
  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{}';
  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS asaas_customer_id TEXT;
  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS asaas_subscription_id TEXT;
  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ;
  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;
  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
  ALTER TABLE tenants ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

  ALTER TABLE users ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
  ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'reception';
  ALTER TABLE users ADD COLUMN IF NOT EXISTS specialty TEXT;

  CREATE TABLE IF NOT EXISTS specialties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT UNIQUE NOT NULL,
    description TEXT,
    category TEXT,
    icon TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS tenant_specialties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    specialty_id UUID REFERENCES specialties(id) ON DELETE CASCADE,
    configured_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (tenant_id, specialty_id)
  );

  CREATE TABLE IF NOT EXISTS specialty_features (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    specialty_id UUID REFERENCES specialties(id) ON DELETE CASCADE,
    feature_name TEXT UNIQUE NOT NULL,
    is_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
  );
  ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_secret TEXT;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN DEFAULT FALSE;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
  ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
`;

function getPool(): Pool {
  if (!pool) {
    const isSSL = DATABASE_URL.includes("supabase.co") || DATABASE_URL.includes("supabase.com") || process.env.NODE_ENV === "production" || (!DATABASE_URL.includes("localhost") && !DATABASE_URL.includes("127.0.0.1"));
    pool = new Pool({
      connectionString: DATABASE_URL,
      connectionTimeoutMillis: 5000,
      statement_timeout: 10000,
      ...(isSSL ? { ssl: { rejectUnauthorized: false } } : {})
    });
    pool.on("error", (err) => {
      console.error("[PostgreSQL Pool Error] Unexpected error on idle client:", err.message);
    });
  }
  return pool;
}

export function isDatabaseAvailable(): boolean {
  return /^postgres(ql)?:\/\//i.test(DATABASE_URL);
}

export function getSupabaseRestUrl(): string {
  const configured = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
  const fromDatabaseUrl = /^https?:\/\//i.test(DATABASE_URL) ? DATABASE_URL : "";
  const url = configured || fromDatabaseUrl;
  return url.replace(/\/rest\/v1\/?$/i, "").replace(/\/$/, "");
}

export function getSupabaseServiceKey(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY
    || process.env.SUPABASE_SERVICE_ROLE
    || process.env.SUPABASE_SERVICE_KEY
    || process.env.SUPABASE_KEY
    || "";
}

export function isSupabaseRestAvailable(): boolean {
  return Boolean(getSupabaseRestUrl() && getSupabaseServiceKey());
}

async function supabaseRestRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = getSupabaseRestUrl();
  const key = getSupabaseServiceKey();
  if (!url || !key) throw new Error("Supabase REST URL/service role key not configured.");
  const headers = new Headers(init.headers);
  headers.set("apikey", key);
  headers.set("Authorization", `Bearer ${key}`);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`${url}/rest/v1/${path.replace(/^\/+/, "")}`, { ...init, headers });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const message = data?.message || data?.hint || text || `Supabase REST error ${response.status}`;
    throw new Error(message);
  }
  return data as T;
}

export async function supabaseRestFindOne<T>(table: string, queryString: string): Promise<T | null> {
  const rows = await supabaseRestRequest<T[]>(`${table}?${queryString}&limit=1`);
  return rows[0] || null;
}

export async function supabaseRestInsert<T>(table: string, row: Record<string, unknown>): Promise<T> {
  const rows = await supabaseRestRequest<T[]>(table, {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(row)
  });
  return rows[0] as T;
}

export async function supabaseRestUpdate<T>(table: string, filter: string, row: Record<string, unknown>): Promise<T | null> {
  const rows = await supabaseRestRequest<T[]>(`${table}?${filter}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(row)
  });
  return rows[0] || null;
}

export async function supabaseRestDelete(table: string, filter: string): Promise<boolean> {
  await supabaseRestRequest(`${table}?${filter}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" }
  });
  return true;
}

export async function query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]> {
  if (!isDatabaseAvailable()) {
    throw new Error("Database not configured. Set DATABASE_URL environment variable.");
  }
  const result: QueryResult<T> = await getPool().query(text, params);
  return result.rows;
}

export async function queryOne<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] || null;
}

export async function endPool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

export async function ensureCoreAuthSchema(): Promise<void> {
  if (!isDatabaseAvailable()) return;
  try {
    try {
      await getPool().query("CREATE EXTENSION IF NOT EXISTS pgcrypto;");
    } catch { /* ignore extension notice on Supabase */ }
    await getPool().query(CORE_SCHEMA_SQL);
  } catch (err) {
    console.warn("[ensureCoreAuthSchema] Notice:", err instanceof Error ? err.message : err);
  }
}

function readMigrationFile(filename: string): string {
  try {
    const filePath = path.join(process.cwd(), "server", "migrations", filename);
    return fs.readFileSync(filePath, "utf-8");
  } catch {
    const fallbackPath = path.join(__dirname, "migrations", filename);
    try {
      return fs.readFileSync(fallbackPath, "utf-8");
    } catch {
      console.warn(`Migration file ${filename} not found, skipping.`);
      return "";
    }
  }
}

export async function runMigrations(): Promise<void> {
  if (!isDatabaseAvailable()) return;

  try {
    const client = await getPool().connect();
    try {
      try {
        await client.query("CREATE EXTENSION IF NOT EXISTS pgcrypto;");
      } catch { /* ignore extension notice */ }

      // Execute statements individually to support PgBouncer transaction poolers
      const statements = CORE_SCHEMA_SQL.split(";").map(s => s.trim()).filter(Boolean);
      for (const stmt of statements) {
        try {
          await client.query(stmt);
        } catch { /* ignore table/column already exists */ }
      }

      try {
        await client.query(`
          CREATE TABLE IF NOT EXISTS _migrations (
            id SERIAL PRIMARY KEY,
            name TEXT NOT NULL UNIQUE,
            executed_at TIMESTAMPTZ DEFAULT NOW()
          );
        `);
      } catch { /* fallthrough */ }

      const migrationFiles = [
        { name: "001_initial_schema", sql: `${CORE_SCHEMA_SQL}` },
        { name: "003_complete_360", sql: readMigrationFile("003_complete_360.sql") },
        { name: "004_rls_policies", sql: readMigrationFile("0004_rls_policies.sql") },
        { name: "005_tiss_expansion", sql: readMigrationFile("005_tiss_expansion.sql") },
        { name: "006_whatsapp_tables", sql: readMigrationFile("006_whatsapp_tables.sql") },
        { name: "007_specialty_engine", sql: readMigrationFile("007_specialty_engine.sql") },
        { name: "008_phase_specialties", sql: readMigrationFile("008_phase_specialties.sql") },
        { name: "009_phase2_to_5_schemas", sql: readMigrationFile("009_phase2_to_5_schemas.sql") },
        { name: "010_phase6_and_7", sql: readMigrationFile("010_phase6_and_7.sql") }
      ];

      for (const migration of migrationFiles) {
        try {
          const exists = await client.query("SELECT id FROM _migrations WHERE name = $1", [migration.name]);
          if (exists.rows.length === 0 && migration.sql.trim()) {
            await client.query(migration.sql);
            await client.query("INSERT INTO _migrations (name) VALUES ($1)", [migration.name]);
          }
        } catch (migErr) {
          console.warn(`[runMigrations] Migration ${migration.name} notice:`, migErr instanceof Error ? migErr.message : String(migErr));
        }
      }
      console.log("Database migrations checked/completed.");
    } finally {
      client.release();
    }
  } catch (err) {
    console.warn("[runMigrations] Database connection notice:", err instanceof Error ? err.message : String(err));
  }
}

export async function runSeed(): Promise<void> {
  if (!isDatabaseAvailable()) return;

  const client = await getPool().connect();
  try {
    const tenantRes = await client.query("SELECT id FROM tenants LIMIT 1");
    let tenantId = tenantRes.rows[0]?.id;
    if (!tenantId) {
      const res = await client.query("INSERT INTO tenants (slug, legal_name, trade_name) VALUES ('default', 'Consultio Med', 'Consultio Med') RETURNING id");
      tenantId = res.rows[0].id;
    }

    for (const user of seedUsers) {
      if (!user.email) continue;
      const exists = await client.query("SELECT id FROM users WHERE email = $1", [user.email]);
      if (exists.rows.length === 0) {
        await client.query(
          "INSERT INTO users (tenant_id, email, name, password_hash, role, specialty, is_active) VALUES ($1, $2, $3, $4, $5, $6, $7)",
          [tenantId, user.email, user.name, user.passwordHash, user.role, user.specialty || null, user.isActive]
        );
      }
    }

    const masterEmails = Array.from(new Set([
      (process.env.PLATFORM_OWNER_EMAIL?.trim().toLowerCase()) || "",
      "wootechsc@gmail.com",
      "wootechsc@outlook.com"
    ])).filter(Boolean);
    const ownerPassword = process.env.PLATFORM_OWNER_PASSWORD || "Argo@15077399brsc";
    const ownerHash = bcrypt.hashSync(ownerPassword, 10);

    for (const ownerEmail of masterEmails) {
      const exists = await client.query("SELECT id FROM users WHERE LOWER(email) = LOWER($1)", [ownerEmail]);
      if (exists.rows.length > 0) {
        await client.query(
          `UPDATE users
           SET tenant_id = NULL,
               name = COALESCE(NULLIF(name, ''), 'Super Admin'),
               password_hash = $1,
               role = 'super_admin',
               is_active = TRUE,
               updated_at = NOW()
           WHERE id = $2`,
          [ownerHash, exists.rows[0].id]
        );
      } else {
        await client.query(
          `INSERT INTO users (tenant_id, email, name, password_hash, role, specialty, is_active)
           VALUES (NULL, $1, 'Super Admin', $2, 'super_admin', NULL, TRUE)`,
          [ownerEmail, ownerHash]
        );
      }
    }
    console.log(`Platform owners ensured.`);
    console.log("Database seeded with default users.");
  } catch (error) {
    console.error("Seed error:", error);
  } finally {
    client.release();
  }
}
