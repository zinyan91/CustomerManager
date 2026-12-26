export const DEFAULT_ALLOWED_ORIGINS: readonly string[] = [
  'https://crm.felixhome.tech',
  'https://office.felixhome.tech',
  'https://docs.felixhome.tech',
  'https://tracuu.felixhome.tech',
  'https://reports.felixhome.tech',
];

const DEFAULT_ALLOW_HEADERS = 'authorization, x-client-info, apikey, content-type';
const DEFAULT_METHODS = 'POST, OPTIONS';
const LOCALHOST_ORIGIN_RE = /^http:\/\/(localhost|127\.0\.0\.1)(?::(\d{1,5}))?$/;

export interface CorsOptions {
  methods?: string;
  allowHeaders?: string;
  noStore?: boolean;
  allowedOrigins?: string | readonly string[];
  allowLocalhost?: boolean;
}

function readEnv(name: string): string | undefined {
  const g = globalThis as { Deno?: { env?: { get?: (key: string) => string | undefined } } };
  return g.Deno?.env?.get?.(name);
}

function normalizeOrigin(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

function isLocalhostOrigin(origin: string): boolean {
  const match = LOCALHOST_ORIGIN_RE.exec(origin);
  if (!match) return false;
  if (!match[2]) return true;
  const port = Number(match[2]);
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

export function parseAllowedOrigins(raw: string | readonly string[] | undefined): string[] {
  if (!raw) return [];
  const list = typeof raw === 'string' ? raw.split(',') : raw;
  return list
    .map(normalizeOrigin)
    .filter((origin) => origin.length > 0 && origin !== '*' && origin.toLowerCase() !== 'null');
}

export function isAllowedOrigin(
  origin: string | null | undefined,
  options: Pick<CorsOptions, 'allowedOrigins' | 'allowLocalhost'> = {},
): boolean {
  if (!origin) return false;
  const normalized = normalizeOrigin(origin);
  if (!normalized || normalized === '*' || normalized.toLowerCase() === 'null') return false;

  const rawEnv = options.allowedOrigins !== undefined ? options.allowedOrigins : readEnv('ALLOWED_ORIGINS');
  const configured = parseAllowedOrigins(rawEnv);
  if (configured.length > 0) {
    if (configured.includes(normalized)) return true;
    return options.allowLocalhost === true && isLocalhostOrigin(normalized);
  }

  if (DEFAULT_ALLOWED_ORIGINS.includes(normalized)) return true;
  return options.allowLocalhost !== false && isLocalhostOrigin(normalized);
}

export function buildCorsHeaders(req: Request, options: CorsOptions = {}): Record<string, string> {
  const origin = req.headers.get('Origin');
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': options.allowHeaders ?? DEFAULT_ALLOW_HEADERS,
    'Access-Control-Allow-Methods': options.methods ?? DEFAULT_METHODS,
    Vary: 'Origin',
  };

  if (origin && isAllowedOrigin(origin, options)) {
    headers['Access-Control-Allow-Origin'] = normalizeOrigin(origin);
  }
  if (options.noStore) {
    headers['Cache-Control'] = 'no-store';
  }
  return headers;
}
