type LogLevel = "debug" | "info" | "warn" | "error";

interface LogEntry {
  level: LogLevel;
  message: string;
  requestId?: string;
  userId?: string;
  tenantId?: string;
  meta?: Record<string, unknown>;
  timestamp: string;
}

const LOG_LEVEL: LogLevel = (process.env.LOG_LEVEL as LogLevel) || "info";
const LEVEL_PRIORITY: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };

function shouldLog(level: LogLevel): boolean {
  return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[LOG_LEVEL];
}

const SENSITIVE_KEY_PATTERN = /pass(word)?|secret|token|authorization|cookie|cpf|apikey|api_key/i;

function sanitizeMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      out[k] = "[REDACTED]";
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      out[k] = sanitizeMeta(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}

function formatLog(entry: LogEntry): string {
  const safeEntry: LogEntry = { ...entry, meta: sanitizeMeta(entry.meta) };
  if (process.env.NODE_ENV === "production") {
    return JSON.stringify(safeEntry);
  }
  const base = `[${safeEntry.timestamp}] [${safeEntry.level.toUpperCase()}]`;
  const req = safeEntry.requestId ? ` [${safeEntry.requestId}]` : "";
  const user = safeEntry.userId ? ` [user:${safeEntry.userId}]` : "";
  const tenant = safeEntry.tenantId ? ` [tenant:${safeEntry.tenantId}]` : "";
  const meta = safeEntry.meta ? ` ${JSON.stringify(safeEntry.meta)}` : "";
  return `${base}${req}${user}${tenant} ${safeEntry.message}${meta}`;
}

export function log(level: LogLevel, message: string, context?: { requestId?: string; userId?: string; tenantId?: string; meta?: Record<string, unknown> }) {
  if (!shouldLog(level)) return;
  const entry: LogEntry = {
    level,
    message,
    requestId: context?.requestId,
    userId: context?.userId,
    tenantId: context?.tenantId,
    meta: context?.meta,
    timestamp: new Date().toISOString(),
  };
  const formatted = formatLog(entry);
  if (level === "error") {
    console.error(formatted);
  } else if (level === "warn") {
    console.warn(formatted);
  } else {
    console.log(formatted);
  }
}

export const logger = {
  debug: (msg: string, ctx?: Parameters<typeof log>[2]) => log("debug", msg, ctx),
  info: (msg: string, ctx?: Parameters<typeof log>[2]) => log("info", msg, ctx),
  warn: (msg: string, ctx?: Parameters<typeof log>[2]) => log("warn", msg, ctx),
  error: (msg: string, ctx?: Parameters<typeof log>[2]) => log("error", msg, ctx),
};
