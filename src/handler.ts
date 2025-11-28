/**
 * Request handlers for URL shortener
 */

import {
  generateSlug,
  isValidUrl,
  isAllowedDomain,
  isExpired,
  getCurrentTimestamp,
  jsonResponse,
  errorResponse,
  checkRateLimit,
  getClientIp,
} from './utils';

export interface Env {
  DB: D1Database;
  LINK_CACHE: KVNamespace;
  BASE_URL: string;
  ALLOWED_DOMAINS: string;
}

interface Link {
  id: number;
  slug: string;
  original_url: string;
  created_at: string;
  expiry: string | null;
  count: number;
}

/**
 * POST /api/shorten
 * Create a new short URL
 */
export async function handleShorten(request: Request, env: Env): Promise<Response> {
  try {
    // Rate limiting
    const clientIp = getClientIp(request);
    const rateLimitOk = await checkRateLimit(clientIp, env.LINK_CACHE, 10, 60);
    if (!rateLimitOk) {
      return errorResponse('Rate limit exceeded. Please try again later.', 429);
    }

    // Parse request body
    const body = await request.json() as { url: string; expiry?: string };
    const { url, expiry } = body;

    if (!url) {
      return errorResponse('Missing required field: url');
    }

    // Validate URL
    if (!isValidUrl(url)) {
      return errorResponse('Invalid URL format');
    }

    // Check allowed domains
    if (!isAllowedDomain(url, env.ALLOWED_DOMAINS)) {
      return errorResponse('URL domain is not allowed');
    }

    // Validate expiry if provided
    if (expiry) {
      try {
        const expiryDate = new Date(expiry);
        if (expiryDate.getTime() < Date.now()) {
          return errorResponse('Expiry date must be in the future');
        }
      } catch {
        return errorResponse('Invalid expiry date format');
      }
    }

    // Check if URL already exists
    const existing = await env.DB.prepare(
      'SELECT slug, original_url, expiry FROM links WHERE original_url = ? AND (expiry IS NULL OR expiry > ?)'
    )
      .bind(url, getCurrentTimestamp())
      .first<Link>();

    if (existing) {
      return jsonResponse({
        short_url: `${env.BASE_URL}/${existing.slug}`,
        original_url: existing.original_url,
        expiry: existing.expiry,
      });
    }

    // Generate unique slug
    let slug: string;
    let attempts = 0;
    const maxAttempts = 10;

    do {
      slug = generateSlug();
      const conflict = await env.DB.prepare('SELECT slug FROM links WHERE slug = ?')
        .bind(slug)
        .first();

      if (!conflict) break;

      attempts++;
      if (attempts >= maxAttempts) {
        return errorResponse('Failed to generate unique slug. Please try again.', 500);
      }
    } while (attempts < maxAttempts);

    // Insert into D1
    const createdAt = getCurrentTimestamp();
    await env.DB.prepare(
      'INSERT INTO links (slug, original_url, created_at, expiry, count) VALUES (?, ?, ?, ?, 0)'
    )
      .bind(slug, url, createdAt, expiry || null)
      .run();

    // Store in KV for fast lookups
    await env.LINK_CACHE.put(
      `link:${slug}`,
      JSON.stringify({
        original_url: url,
        expiry: expiry || null,
      }),
      expiry ? { expiration: Math.floor(new Date(expiry).getTime() / 1000) } : undefined
    );

    return jsonResponse({
      short_url: `${env.BASE_URL}/${slug}`,
      original_url: url,
      expiry: expiry || null,
    }, 201);
  } catch (error) {
    console.error('Error in handleShorten:', error);
    return errorResponse('Internal server error', 500);
  }
}

/**
 * GET /:slug
 * Redirect to original URL
 */
export async function handleRedirect(slug: string, request: Request, env: Env): Promise<Response> {
  try {
    // Try Cache API first
    const cache = caches.default;
    const cacheKey = new Request(`${env.BASE_URL}/cache/${slug}`, request);
    let cachedResponse = await cache.match(cacheKey);

    if (cachedResponse) {
      // Increment counter asynchronously (don't wait)
      incrementCounter(slug, env);
      return cachedResponse;
    }

    // Try KV next
    const kvData = await env.LINK_CACHE.get(`link:${slug}`);
    let originalUrl: string | null = null;
    let expiry: string | null = null;

    if (kvData) {
      const data = JSON.parse(kvData);
      originalUrl = data.original_url;
      expiry = data.expiry;

      // Check expiry
      if (isExpired(expiry)) {
        return new Response('Link expired', { status: 410 });
      }
    } else {
      // Fallback to D1
      const link = await env.DB.prepare(
        'SELECT original_url, expiry FROM links WHERE slug = ?'
      )
        .bind(slug)
        .first<Link>();

      if (!link) {
        return new Response('Link not found', { status: 404 });
      }

      originalUrl = link.original_url;
      expiry = link.expiry;

      // Check expiry
      if (isExpired(expiry)) {
        return new Response('Link expired', { status: 410 });
      }

      // Update KV cache
      await env.LINK_CACHE.put(
        `link:${slug}`,
        JSON.stringify({
          original_url: originalUrl,
          expiry: expiry,
        }),
        expiry ? { expiration: Math.floor(new Date(expiry).getTime() / 1000) } : undefined
      );
    }

    // Create redirect response
    const response = new Response(null, {
      status: 302,
      headers: {
        'Location': originalUrl,
        'Cache-Control': 'public, max-age=86400', // 24 hours
      },
    });

    // Store in Cache API
    await cache.put(cacheKey, response.clone());

    // Increment counter asynchronously
    incrementCounter(slug, env);

    return response;
  } catch (error) {
    console.error('Error in handleRedirect:', error);
    return new Response('Internal server error', { status: 500 });
  }
}

/**
 * Increment visit counter (async, don't block redirect)
 */
async function incrementCounter(slug: string, env: Env): Promise<void> {
  try {
    await env.DB.prepare('UPDATE links SET count = count + 1 WHERE slug = ?')
      .bind(slug)
      .run();
  } catch (error) {
    console.error('Error incrementing counter:', error);
  }
}

/**
 * GET /api/stats/:slug
 * Get link statistics
 */
export async function handleStats(slug: string, env: Env): Promise<Response> {
  try {
    const link = await env.DB.prepare(
      'SELECT slug, original_url, created_at, expiry, count FROM links WHERE slug = ?'
    )
      .bind(slug)
      .first<Link>();

    if (!link) {
      return errorResponse('Link not found', 404);
    }

    return jsonResponse({
      slug: link.slug,
      original_url: link.original_url,
      count: link.count,
      created_at: link.created_at,
      expiry: link.expiry,
    });
  } catch (error) {
    console.error('Error in handleStats:', error);
    return errorResponse('Internal server error', 500);
  }
}

/**
 * GET /api/health
 * Health check endpoint
 */
export async function handleHealth(env: Env): Promise<Response> {
  try {
    // Test D1 connection
    await env.DB.prepare('SELECT 1').first();

    return jsonResponse({
      status: 'healthy',
      timestamp: getCurrentTimestamp(),
    });
  } catch (error) {
    console.error('Health check failed:', error);
    return errorResponse('Service unhealthy', 503);
  }
}
