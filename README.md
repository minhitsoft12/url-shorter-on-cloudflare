# Cloudflare Worker URL Shortener

A serverless URL shortener built with Cloudflare Workers, D1 Database, KV storage, and Cache API. Features click tracking, expiry support, rate limiting, and performance optimization for long-term link sharing.

## Features

- **Short URL Generation**: Create short links with 6-character random slugs
- **Click Tracking**: Track visits for each shortened URL
- **Expiry Support**: Optional expiration dates for links
- **Multi-Layer Caching**: Cache API + KV + D1 for optimal performance
- **Rate Limiting**: IP-based rate limiting using KV
- **Domain Whitelist**: Only allow URLs from specified domains
- **Analytics**: Get statistics for any shortened URL
- **Cost-Optimized**: Minimal D1 queries through aggressive caching

## Project Structure

```
url-shorter/
├── wrangler.toml           # Cloudflare Worker configuration
├── package.json            # Dependencies and scripts
├── src/
│   ├── index.ts           # Main worker entry point
│   ├── handler.ts         # Request handlers
│   ├── utils.ts           # Utility functions
│   └── db/
│       └── schema.sql     # D1 database schema
├── PROMPT.md              # Project requirements
└── README.md              # This file
```

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Create D1 Database

```bash
npm run d1:create
```

This will output a database ID. Copy it and update `wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "links-db"
database_id = "YOUR_DATABASE_ID_HERE"
```

### 3. Initialize Database Schema

For local development:

```bash
npm run d1:execute:local
```

For production:

```bash
npm run d1:execute
```

### 4. Create KV Namespace

```bash
npm run kv:create
```

This will output a namespace ID. Copy it and update `wrangler.toml`:

```toml
[[kv_namespaces]]
binding = "LINK_CACHE"
id = "YOUR_KV_NAMESPACE_ID_HERE"
```

### 5. Configure Environment Variables

Update `wrangler.toml` with your settings:

```toml
[vars]
BASE_URL = "https://your-worker.workers.dev"
ALLOWED_DOMAINS = "doamin.com,example.com"
```

- `BASE_URL`: Your worker's public URL
- `ALLOWED_DOMAINS`: Comma-separated list of domains allowed for shortening

### 6. Deploy

For local development:

```bash
npm run dev
```

For production deployment:

```bash
npm run deploy
```

## API Endpoints

### POST /api/shorten

Create a new short URL.

**Request:**

```json
{
  "url": "https://example.com/very/long/link",
  "expiry": "2026-12-31T00:00:00Z"  // optional
}
```

**Response:**

```json
{
  "short_url": "https://short.mydomain.workers.dev/abc123",
  "original_url": "https://example.com/very/long/link",
  "expiry": "2026-12-31T00:00:00Z"
}
```

**Features:**
- Generates unique 6-character slug
- Returns existing short URL if the same URL was already shortened
- Validates URL format and domain whitelist
- Rate limited to 10 requests per minute per IP

### GET /:slug

Redirect to the original URL.

**Response:**
- `302 Found`: Redirect to original URL
- `404 Not Found`: Slug doesn't exist
- `410 Gone`: Link has expired

**Features:**
- Increments click counter
- Uses Cache API (24-hour cache)
- Fallback to KV, then D1
- Non-blocking counter updates

### GET /api/stats/:slug

Get statistics for a shortened URL.

**Response:**

```json
{
  "slug": "abc123",
  "original_url": "https://example.com/very/long/link",
  "count": 42,
  "created_at": "2025-10-17T00:00:00Z",
  "expiry": null
}
```

### GET /api/health

Health check endpoint.

**Response:**

```json
{
  "status": "healthy",
  "timestamp": "2025-10-17T12:00:00Z"
}
```

## Caching Strategy

The system uses a three-tier caching approach for optimal performance:

1. **Cache API** (Edge Cache)
   - Caches redirect responses for 24 hours
   - Reduces KV and D1 lookups
   - Automatically invalidated on updates

2. **KV Storage**
   - Ultra-fast key-value lookups
   - Stores `{slug: original_url}` pairs
   - TTL matches link expiry
   - Used for rate limiting

3. **D1 Database**
   - Source of truth for all data
   - Stores click counts and metadata
   - Only queried on cache misses

## Rate Limiting

Rate limiting is enforced per IP address:

- **Limit**: 10 requests per minute
- **Scope**: Only applies to `/api/shorten` endpoint
- **Storage**: KV namespace with automatic expiration
- **Headers**: Uses `CF-Connecting-IP` for accurate client IP

## Performance Optimizations

1. **Async Counter Updates**: Click counts are incremented asynchronously without blocking redirects
2. **KV-First Lookups**: Fast KV lookups before querying D1
3. **Edge Caching**: 24-hour cache for redirect responses
4. **Index Optimization**: Database indexes on `slug` and `expiry`
5. **Connection Pooling**: D1 automatically manages connections

## Security Features

1. **Domain Whitelist**: Only allow URLs from approved domains
2. **Rate Limiting**: Prevent abuse with IP-based limits
3. **URL Validation**: Strict validation of input URLs
4. **CORS Headers**: Configurable cross-origin access
5. **Expiry Enforcement**: Automatic link expiration

## Example Usage

### Using curl

Create a short URL:

```bash
curl -X POST https://your-worker.workers.dev/api/shorten \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com/long-url"}'
```

Get statistics:

```bash
curl https://your-worker.workers.dev/api/stats/abc123
```

### Using JavaScript

```javascript
// Create short URL
const response = await fetch('https://your-worker.workers.dev/api/shorten', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: 'https://example.com/long-url',
    expiry: '2026-12-31T00:00:00Z'
  })
});

const data = await response.json();
console.log(data.short_url);
```

## Monitoring

View live logs:

```bash
npm run tail
```

Monitor your worker's performance in the Cloudflare dashboard:
- Request count
- Error rate
- Response time
- D1 query performance
- KV read/write operations

## Cost Estimation

Cloudflare Workers pricing (as of 2025):

- **Workers**: 100,000 requests/day free, then $0.50 per million
- **KV**: 100,000 reads/day free, 1,000 writes/day free
- **D1**: 5 million reads/month free, 100,000 writes/month free
- **Cache API**: Free

With caching enabled, most requests hit the Cache API or KV, keeping costs minimal.

## Future Enhancements

- [ ] Admin dashboard for link management
- [ ] Custom slug support
- [ ] QR code generation
- [ ] Analytics dashboard with charts
- [ ] Bulk import/export
- [ ] Scheduled cleanup of expired links
- [ ] Custom domains support
- [ ] Link password protection
- [ ] Preview page before redirect

## Troubleshooting

### Database not found

Make sure you've created the D1 database and updated the `database_id` in `wrangler.toml`.

### KV namespace errors

Ensure you've created the KV namespace and updated the `id` in `wrangler.toml`.

### Rate limiting issues

Rate limits are stored in KV. Clear the namespace or adjust limits in `src/utils.ts:checkRateLimit()`.

### Cache not working

Cache API works only in production. Use `wrangler deploy` and test on the live worker.

## License

MIT

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.
