/**
 * Cloudflare Worker URL Shortener
 * Main entry point
 */

import { handleShorten, handleRedirect, handleStats, handleHealth, Env } from './handler';
import { errorResponse } from './utils';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // CORS headers for API endpoints
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: corsHeaders,
      });
    }

    try {
      // Health check endpoint
      if (path === '/api/health' && request.method === 'GET') {
        const response = await handleHealth(env);
        Object.entries(corsHeaders).forEach(([key, value]) => {
          response.headers.set(key, value);
        });
        return response;
      }

      // POST /api/shorten - Create short URL
      if (path === '/api/shorten' && request.method === 'POST') {
        const response = await handleShorten(request, env);
        Object.entries(corsHeaders).forEach(([key, value]) => {
          response.headers.set(key, value);
        });
        return response;
      }

      // GET /api/stats/:slug - Get statistics
      if (path.startsWith('/api/stats/') && request.method === 'GET') {
        const slug = path.split('/api/stats/')[1];
        if (!slug) {
          return errorResponse('Missing slug parameter', 400);
        }
        const response = await handleStats(slug, env);
        Object.entries(corsHeaders).forEach(([key, value]) => {
          response.headers.set(key, value);
        });
        return response;
      }

      // GET /:slug - Redirect to original URL
      if (path.length > 1 && !path.startsWith('/api/') && request.method === 'GET') {
        const slug = path.substring(1); // Remove leading slash
        return await handleRedirect(slug, request, env);
      }

      // Default: API documentation
      if (path === '/' && request.method === 'GET') {
        return new Response(
          JSON.stringify({
            name: 'Cloudflare Worker URL Shortener',
            version: '1.0.0',
            endpoints: {
              'POST /api/shorten': 'Create a new short URL',
              'GET /:slug': 'Redirect to original URL',
              'GET /api/stats/:slug': 'Get link statistics',
              'GET /api/health': 'Health check',
            },
            documentation: 'See README.md for full documentation',
          }, null, 2),
          {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              ...corsHeaders,
            },
          }
        );
      }

      // 404 - Not found
      return errorResponse('Not found', 404);
    } catch (error) {
      console.error('Unhandled error:', error);
      return errorResponse('Internal server error', 500);
    }
  },
};
