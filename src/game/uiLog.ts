export type UiLogLevel = 'event' | 'warn' | 'error' | 'exception' | 'rejection';

export interface UiLogEntry {
  ts: string;
  screen: string;
  action: string;
  state: string;
  level: UiLogLevel;
  message?: string;
}

export interface UiLogReportContext {
  version: string;
  viewport: { width: number; height: number };
  userAgent: string;
}

export const UI_LOG_CAPACITY = 200;

export class UiLogBuffer {
  private readonly capacity: number;
  private entries: UiLogEntry[] = [];
  private listeners = new Set<(entry: UiLogEntry) => void>();

  constructor(capacity = UI_LOG_CAPACITY) {
    this.capacity = Math.max(1, Math.floor(capacity));
  }

  public push(entry: Omit<UiLogEntry, 'ts'> & { ts?: string }): UiLogEntry {
    const full: UiLogEntry = {
      ts: entry.ts ?? new Date().toISOString(),
      screen: entry.screen,
      action: entry.action,
      state: entry.state,
      level: entry.level,
      ...(entry.message !== undefined ? { message: String(entry.message).slice(0, 500) } : {}),
    };
    this.entries.push(full);
    if (this.entries.length > this.capacity) {
      this.entries.splice(0, this.entries.length - this.capacity);
    }
    for (const fn of this.listeners) {
      try {
        fn(full);
      } catch {
        // Never let listener errors break logging
      }
    }
    return full;
  }

  public getEntries(): readonly UiLogEntry[] {
    return this.entries.slice();
  }

  public size(): number {
    return this.entries.length;
  }

  public clear(): void {
    this.entries = [];
  }

  public subscribe(listener: (entry: UiLogEntry) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const globalUiLog = new UiLogBuffer(UI_LOG_CAPACITY);

export function formatUiLogReport(
  entries: readonly UiLogEntry[],
  ctx: UiLogReportContext
): string {
  const header = [
    '=== Sylvan Sanctum UI Error Log ===',
    `Version: ${ctx.version || 'unknown'}`,
    `Viewport: ${ctx.viewport.width}x${ctx.viewport.height}`,
    `UserAgent: ${ctx.userAgent}`,
    `ExportedAt: ${new Date().toISOString()}`,
    `Entries: ${entries.length}/${UI_LOG_CAPACITY}`,
    '---',
  ];
  const lines = entries.map((e) => {
    const base = `[${e.ts}] [${e.level.toUpperCase()}] [${e.screen}] ${e.action} (${e.state})`;
    return e.message ? `${base} :: ${e.message}` : base;
  });
  return [...header, ...lines].join('\n');
}

function serializeArgs(args: readonly unknown[]): string {
  return args
    .map((arg) => {
      if (arg instanceof Error) return `${arg.name}: ${arg.message}`;
      if (typeof arg === 'string') return arg;
      try {
        return JSON.stringify(arg);
      } catch {
        return String(arg);
      }
    })
    .join(' ')
    .slice(0, 500);
}

/**
 * Installs console.error/warn, window error, and unhandledrejection capture into globalUiLog.
 * Does not transmit anything over the network.
 */
export function installUiLogCapture(
  getContext: () => { screen: string; state: string },
  buffer: UiLogBuffer = globalUiLog
): () => void {
  if (typeof window === 'undefined') return () => {};

  const origError = console.error.bind(console);
  const origWarn = console.warn.bind(console);

  console.error = (...args: unknown[]) => {
    const ctx = getContext();
    buffer.push({
      screen: ctx.screen,
      action: 'console.error',
      state: ctx.state,
      level: 'error',
      message: serializeArgs(args),
    });
    origError(...args);
  };

  console.warn = (...args: unknown[]) => {
    const ctx = getContext();
    buffer.push({
      screen: ctx.screen,
      action: 'console.warn',
      state: ctx.state,
      level: 'warn',
      message: serializeArgs(args),
    });
    origWarn(...args);
  };

  const onError = (ev: ErrorEvent) => {
    const ctx = getContext();
    buffer.push({
      screen: ctx.screen,
      action: 'window.error',
      state: ctx.state,
      level: 'exception',
      message: ev.error instanceof Error ? `${ev.error.name}: ${ev.error.message}` : ev.message,
    });
  };

  const onRejection = (ev: PromiseRejectionEvent) => {
    const ctx = getContext();
    const reason = ev.reason;
    const msg =
      reason instanceof Error ? `${reason.name}: ${reason.message}` : serializeArgs([reason]);
    buffer.push({
      screen: ctx.screen,
      action: 'unhandledrejection',
      state: ctx.state,
      level: 'rejection',
      message: msg,
    });
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  return () => {
    console.error = origError;
    console.warn = origWarn;
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}

export async function copyUiLogReport(
  version: string,
  buffer: UiLogBuffer = globalUiLog
): Promise<{ ok: boolean; text: string }> {
  const text = formatUiLogReport(buffer.getEntries(), {
    version,
    viewport:
      typeof window !== 'undefined'
        ? { width: window.innerWidth, height: window.innerHeight }
        : { width: 0, height: 0 },
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
  });
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return { ok: true, text };
    }
  } catch {
    // Fall through to execCommand fallback
  }
  try {
    if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(ta);
      return { ok: copied, text };
    }
  } catch {
    // Ignore clipboard fallback error
  }
  return { ok: false, text };
}
