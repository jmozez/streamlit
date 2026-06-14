/**
 * Structured logger — server-side only.
 *
 * Each log entry is formatted as:
 *   [ISO_TIMESTAMP] LEVEL: message {...context}
 *
 * Sentry integration: if SENTRY_DSN is set, errors are forwarded to
 * @sentry/nextjs via dynamic require. The require is wrapped in a try/catch
 * so the logger never throws if Sentry is not installed.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogContext {
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

function timestamp(): string {
  return new Date().toISOString();
}

function formatMessage(level: LogLevel, message: string, context?: LogContext): string {
  const base = `[${timestamp()}] ${level.toUpperCase()}: ${message}`;
  if (context && Object.keys(context).length > 0) {
    try {
      return `${base} ${JSON.stringify(context)}`;
    } catch {
      return `${base} [unserializable context]`;
    }
  }
  return base;
}

function extractErrorContext(error: unknown): LogContext {
  if (error instanceof Error) {
    return { errorName: error.name, errorMessage: error.message };
  }
  if (error !== undefined && error !== null) {
    return { error: String(error) };
  }
  return {};
}

// ---------------------------------------------------------------------------
// Sentry forwarding (best-effort, never throws)
// ---------------------------------------------------------------------------

function trySendToSentry(error: unknown): void {
  if (!process.env.SENTRY_DSN) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Sentry = require('@sentry/nextjs') as { captureException: (e: unknown) => void };
    Sentry.captureException(error);
  } catch {
    // Sentry not installed or failed to load — silently ignore
  }
}

// ---------------------------------------------------------------------------
// Server-side logger
// ---------------------------------------------------------------------------

export const logger = {
  debug(message: string, context?: LogContext): void {
    if (process.env.NODE_ENV !== 'development') return;
    console.debug(formatMessage('debug', message, context));
  },

  info(message: string, context?: LogContext): void {
    console.info(formatMessage('info', message, context));
  },

  warn(message: string, context?: LogContext): void {
    console.warn(formatMessage('warn', message, context));
  },

  error(message: string, error?: unknown, context?: LogContext): void {
    const errorCtx = extractErrorContext(error);
    const mergedContext = { ...errorCtx, ...context };
    console.error(formatMessage('error', message, mergedContext));
    trySendToSentry(error);
  },
};

// ---------------------------------------------------------------------------
// Client-side logger (safe for 'use client' files — no Node.js / Sentry deps)
// ---------------------------------------------------------------------------

export const clientLogger = {
  debug(message: string, context?: LogContext): void {
    if (process.env.NODE_ENV !== 'development') return;
    console.debug(formatMessage('debug', message, context));
  },

  info(message: string, context?: LogContext): void {
    console.info(formatMessage('info', message, context));
  },

  warn(message: string, context?: LogContext): void {
    console.warn(formatMessage('warn', message, context));
  },

  error(message: string, error?: unknown, context?: LogContext): void {
    const errorCtx = extractErrorContext(error);
    const mergedContext = { ...errorCtx, ...context };
    console.error(formatMessage('error', message, mergedContext));
    // No Sentry on the client side — avoids Node.js-specific require()
  },
};
