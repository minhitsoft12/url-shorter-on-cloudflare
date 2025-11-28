# Cloudflare Deployment Guide

Complete guide to deploy your URL shortener to Cloudflare Workers.

## Prerequisites

- [Node.js 18+](https://nodejs.org/) installed
- A [Cloudflare account](https://dash.cloudflare.com/sign-up) (free tier is sufficient)
- Git (optional, for version control)

## Step 1: Install Dependencies

```bash
npm install
```

This installs Wrangler CLI and all dependencies.

## Step 2: Authenticate with Cloudflare

Login to your Cloudflare account:

```bash
npx wrangler login
```

This will:
1. Open your browser
2. Ask you to authorize Wrangler
3. Save authentication tokens locally

**Verify you're logged in:**

```bash
npx wrangler whoami
```

## Step 3: Create D1 Database

Create your production database:

```bash
npx wrangler d1 create links-db
```

**Expected output:**

```
✅ Successfully created DB 'links-db'

[[d1_databases]]
binding = "DB"
database_name = "links-db"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

**Copy the `database_id`** from the output and update `wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "links-db"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"  # ← Paste your actual ID here
```

## Step 4: Initialize Database Schema

Run the SQL schema to create the `links` table:

```bash
npx wrangler d1 execute links-db --remote --file=./src/db/schema.sql
```

**Expected output:**

```
🌀 Executing on remote database links-db (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx):
🌀 To execute on your local development database, remove the --remote flag from your wrangler command.
├ 🚣 Executed 3 commands in 0.123ms
```

**Verify the table was created:**

```bash
npx wrangler d1 execute links-db --remote --command="SELECT name FROM sqlite_master WHERE type='table'"
```

You should see `links` in the output.

## Step 5: Create KV Namespace

Create the KV namespace for caching:

```bash
npx wrangler kv:namespace create LINK_CACHE
```

**Expected output:**

```
🌀 Creating namespace with title "link-shortener-LINK_CACHE"
✨ Success!
Add the following to your configuration file in your kv_namespaces array:
{ binding = "LINK_CACHE", id = "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" }
```

**Copy the `id`** and update `wrangler.toml`:

```toml
[[kv_namespaces]]
binding = "LINK_CACHE"
id = "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"  # ← Paste your actual ID here
```

## Step 6: Configure Environment Variables

Update the `[vars]` section in `wrangler.toml`:

```toml
[vars]
BASE_URL = "https://shorter.minh-p.workers.dev"  # Update with your actual worker URL (you'll get this after first deploy)
ALLOWED_DOMAINS = "doamin.com"  # Comma-separated list of allowed domains
```

**Note:** You can update `BASE_URL` after the first deployment.

## Step 7: Deploy to Cloudflare

Deploy your worker:

```bash
npm run deploy
```

**Expected output:**

```
⛅️ wrangler 3.94.0
-------------------
Total Upload: xx.xx KiB / gzip: xx.xx KiB
Uploaded link-shortener (x.xx sec)
Published link-shortener (x.xx sec)
  https://link-shortener.<your-subdomain>.workers.dev
Current Deployment ID: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
```

**🎉 Your worker is now live!**

## Step 8: Update BASE_URL

Copy your worker URL from the deployment output and update `wrangler.toml`:

```toml
[vars]
BASE_URL = "https://link-shortener.<your-subdomain>.workers.dev"
```

Deploy again to apply the change:

```bash
npm run deploy
```

## Step 9: Test Your Deployment

### Test the health endpoint:

```bash
curl https://link-shortener.<your-subdomain>.workers.dev/api/health
```

**Expected response:**

```json
{
  "status": "healthy",
  "timestamp": "2025-10-17T12:00:00.000Z"
}
```

### Create a short link:

```bash
curl -X POST https://link-shortener.<your-subdomain>.workers.dev/api/shorten \
  -H "Content-Type: application/json" \
  -d '{"url": "https://doamin.com/my-resume"}'
```

**Expected response:**

```json
{
  "short_url": "https://link-shortener.<your-subdomain>.workers.dev/abc123",
  "original_url": "https://doamin.com/my-resume",
  "expiry": null
}
```

### Test the redirect:

Visit the short URL in your browser or use curl:

```bash
curl -I https://link-shortener.<your-subdomain>.workers.dev/abc123
```

You should see a `302 Found` redirect.

### Check statistics:

```bash
curl https://link-shortener.<your-subdomain>.workers.dev/api/stats/abc123
```

## Optional: Add Custom Domain

Want to use your own domain like `short.yourdomain.com`?

### 1. In Cloudflare Dashboard:

1. Go to **Workers & Pages**
2. Click on your **link-shortener** worker
3. Go to **Settings** → **Triggers** → **Custom Domains**
4. Click **Add Custom Domain**
5. Enter your domain (e.g., `short.yourdomain.com`)
6. Click **Add Custom Domain**

### 2. Update wrangler.toml:

```toml
[vars]
BASE_URL = "https://short.yourdomain.com"
```

### 3. Deploy:

```bash
npm run deploy
```

## Monitoring Your Worker

### View live logs:

```bash
npm run tail
```

Or:

```bash
npx wrangler tail
```

### Check metrics in Cloudflare Dashboard:

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. Navigate to **Workers & Pages**
3. Click on **link-shortener**
4. View **Metrics** tab for:
   - Request count
   - Error rate
   - CPU time
   - Duration

## Managing Your Resources

### View D1 databases:

```bash
npx wrangler d1 list
```

### Query your database:

```bash
npx wrangler d1 execute links-db --remote --command="SELECT * FROM links LIMIT 10"
```

### View KV namespaces:

```bash
npx wrangler kv:namespace list
```

### List KV keys:

```bash
npx wrangler kv:key list --namespace-id=your-namespace-id
```

## Local Development

Want to test locally before deploying?

### 1. Create local database:

```bash
npx wrangler d1 execute links-db --local --file=./src/db/schema.sql
```

### 2. Start local dev server:

```bash
npm run dev
```

Your worker will be available at `http://localhost:8787`

### 3. Test locally:

```bash
curl -X POST http://localhost:8787/api/shorten \
  -H "Content-Type: application/json" \
  -d '{"url": "https://doamin.com/test"}'
```

**Note:** Local development uses a local D1 database and KV store. Data won't sync with production.

## Updating Your Worker

After making code changes:

```bash
npm run deploy
```

Wrangler will automatically:
1. Build your TypeScript code
2. Upload to Cloudflare
3. Deploy globally to all edge locations

## Rollback to Previous Version

If something goes wrong:

```bash
npx wrangler rollback
```

This reverts to the previous deployment.

## Environment-Specific Deployments

### Production environment:

```bash
npx wrangler deploy --env production
```

### Staging environment:

First, add to `wrangler.toml`:

```toml
[env.staging]
name = "link-shortener-staging"

[[env.staging.d1_databases]]
binding = "DB"
database_name = "links-db-staging"
database_id = "your-staging-db-id"

[[env.staging.kv_namespaces]]
binding = "LINK_CACHE"
id = "your-staging-kv-id"
```

Then deploy:

```bash
npx wrangler deploy --env staging
```

## Troubleshooting

### Error: "Authentication failed"

```bash
npx wrangler logout
npx wrangler login
```

### Error: "D1 database not found"

Make sure:
1. You created the database: `npx wrangler d1 create links-db`
2. You updated the `database_id` in `wrangler.toml`
3. You're using the correct database name

### Error: "KV namespace not found"

Make sure:
1. You created the namespace: `npx wrangler kv:namespace create LINK_CACHE`
2. You updated the `id` in `wrangler.toml`

### Error: "Exceeded free tier limits"

Check your usage in the Cloudflare dashboard. The free tier includes:
- 100,000 requests/day
- 100,000 KV reads/day
- 1,000 KV writes/day
- 5 million D1 rows read/month
- 100,000 D1 rows written/month

### Deployment takes too long

Cloudflare Workers deploy globally. First deployment can take 1-2 minutes. Subsequent deployments are faster (10-30 seconds).

## Cost Optimization Tips

1. **Use caching aggressively** - Already implemented in the code
2. **Monitor your usage** - Check dashboard regularly
3. **Set up alerts** - Get notified when approaching limits
4. **Cleanup expired links** - Run periodic cleanup jobs
5. **Use Workers Analytics** - Track usage patterns

## Security Best Practices

1. **Never commit secrets** - Use `.dev.vars` for local secrets
2. **Use environment variables** - For sensitive configuration
3. **Enable rate limiting** - Already implemented
4. **Monitor for abuse** - Check logs regularly
5. **Keep dependencies updated** - Run `npm update` regularly

## Next Steps

- ✅ Set up custom domain
- ✅ Configure monitoring alerts
- ✅ Set up CI/CD with GitHub Actions
- ✅ Add more analytics
- ✅ Build a frontend UI

## Resources

- [Cloudflare Workers Documentation](https://developers.cloudflare.com/workers/)
- [D1 Database Documentation](https://developers.cloudflare.com/d1/)
- [Workers KV Documentation](https://developers.cloudflare.com/kv/)
- [Wrangler CLI Reference](https://developers.cloudflare.com/workers/wrangler/)

## Support

- [Cloudflare Community](https://community.cloudflare.com/)
- [Discord](https://discord.gg/cloudflaredev)
- [GitHub Issues](https://github.com/cloudflare/workers-sdk/issues)

---

**Deployment Complete!** 🚀

Your URL shortener is now live on Cloudflare's global edge network.
