# Quick Start Guide

Get your URL shortener up and running in 5 minutes!

## Prerequisites

- Node.js 18+ installed
- A Cloudflare account (free tier works)
- Wrangler CLI (will be installed with npm)

## Step-by-Step Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Login to Cloudflare

```bash
npx wrangler login
```

This will open your browser to authenticate with Cloudflare.

### 3. Create D1 Database

```bash
npm run d1:create
```

**Output will look like:**
```
✅ Successfully created DB 'links-db'
database_id = "abc123-def456-ghi789"
```

Copy the `database_id` and update `wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "links-db"
database_id = "abc123-def456-ghi789"  # <- Paste here
```

### 4. Create KV Namespace

```bash
npm run kv:create
```

**Output will look like:**
```
✅ Created namespace with id "xyz789-abc123-def456"
```

Copy the `id` and update `wrangler.toml`:

```toml
[[kv_namespaces]]
binding = "LINK_CACHE"
id = "xyz789-abc123-def456"  # <- Paste here
```

### 5. Initialize Database

```bash
npm run d1:execute
```

This creates the `links` table in your D1 database.

### 6. Deploy!

```bash
npm run deploy
```

**You'll see:**
```
✨ Published link-shortener
   https://link-shortener.your-subdomain.workers.dev
```

### 7. Update BASE_URL

Copy your worker URL and update `wrangler.toml`:

```toml
[vars]
BASE_URL = "https://link-shortener.your-subdomain.workers.dev"
```

Then deploy again:

```bash
npm run deploy
```

## Test Your Worker

### Create a short link:

```bash
curl -X POST https://link-shortener.your-subdomain.workers.dev/api/shorten \
  -H "Content-Type: application/json" \
  -d '{"url": "https://github.com/anthropics/claude-code"}'
```

**Response:**
```json
{
  "short_url": "https://link-shortener.your-subdomain.workers.dev/abc123",
  "original_url": "https://github.com/anthropics/claude-code",
  "expiry": null
}
```

### Test the redirect:

Visit the short URL in your browser or:

```bash
curl -L https://link-shortener.your-subdomain.workers.dev/abc123
```

### Check statistics:

```bash
curl https://link-shortener.your-subdomain.workers.dev/api/stats/abc123
```

**Response:**
```json
{
  "slug": "abc123",
  "original_url": "https://github.com/anthropics/claude-code",
  "count": 1,
  "created_at": "2025-10-17T12:00:00Z",
  "expiry": null
}
```

## Local Development

Want to test locally before deploying?

```bash
npm run dev
```

This starts a local server at `http://localhost:8787`

**Note:** For local development, initialize the local database:

```bash
npm run d1:execute:local
```

## Common Issues

### "Database not found"

Make sure you've:
1. Created the D1 database with `npm run d1:create`
2. Updated the `database_id` in `wrangler.toml`
3. Run `npm run d1:execute` to create the schema

### "KV namespace not found"

Make sure you've:
1. Created the KV namespace with `npm run kv:create`
2. Updated the `id` in `wrangler.toml`

### "URL domain is not allowed"

By default, the worker restricts which domains can be shortened. Update `ALLOWED_DOMAINS` in `wrangler.toml`:

```toml
[vars]
ALLOWED_DOMAINS = "github.com,example.com,your-domain.com"
```

Or remove the restriction by setting it to an empty string:

```toml
[vars]
ALLOWED_DOMAINS = ""
```

## Next Steps

- Configure your custom domain in Cloudflare dashboard
- Set up monitoring and alerts
- Adjust rate limits in `src/utils.ts`
- Add more security features
- Build a frontend UI

## Need Help?

- Check the full [README.md](./README.md)
- Review the [PROMPT.md](./PROMPT.md) for feature details
- Check [Cloudflare Workers docs](https://developers.cloudflare.com/workers/)
- Check [Cloudflare D1 docs](https://developers.cloudflare.com/d1/)

Happy shortening!
