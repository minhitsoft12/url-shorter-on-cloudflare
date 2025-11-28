/**
 * Utility functions for the URL shortener
 */

/**
 * Generate a random 6-character slug
 */
export function generateSlug(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let slug = '';
  for (let i = 0; i < 6; i++) {
    slug += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return slug;
}

/**
 * Validate URL format
 */
export function isValidUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Check if URL is from an allowed domain
 */
export function isAllowedDomain(url: string, allowedDomains: string): boolean {
  if (!allowedDomains || allowedDomains.trim() === '') {
    return true; // No restrictions if ALLOWED_DOMAINS is not set
  }

  try {
    const parsed = new URL(url);
    const domains = allowedDomains.split(',').map(d => d.trim());

    return domains.some(domain =>
      parsed.hostname === domain ||
      parsed.hostname.endsWith('.' + domain)
    );
  } catch {
    return false;
  }
}

/**
 * Check if a link has expired
 */
export function isExpired(expiry: string | null): boolean {
  if (!expiry) return false;

  try {
    const expiryDate = new Date(expiry);
    return expiryDate.getTime() < Date.now();
  } catch {
    return false;
  }
}

/**
 * Get current ISO timestamp
 */
export function getCurrentTimestamp(): string {
  return new Date().toISOString();
}

/**
 * Create a JSON response
 */
export function jsonResponse(data: any, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

/**
 * Create an error response
 */
export function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status);
}

/**
 * Rate limiting check using KV
 */
export async function checkRateLimit(
  ip: string,
  kv: KVNamespace,
  limit: number = 10,
  windowSeconds: number = 60
): Promise<boolean> {
  const key = `ratelimit:${ip}`;
  const current = await kv.get(key);

  if (!current) {
    await kv.put(key, '1', { expirationTtl: windowSeconds });
    return true;
  }

  const count = parseInt(current, 10);
  if (count >= limit) {
    return false;
  }

  await kv.put(key, (count + 1).toString(), { expirationTtl: windowSeconds });
  return true;
}

/**
 * Get client IP from request
 */
export function getClientIp(request: Request): string {
  return request.headers.get('CF-Connecting-IP') ||
         request.headers.get('X-Forwarded-For')?.split(',')[0] ||
         'unknown';
}
