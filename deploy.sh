#!/bin/bash

# Cloudflare Worker URL Shortener - Deployment Script
# This script helps you deploy the URL shortener step by step

set -e

echo "🚀 Cloudflare Worker URL Shortener - Deployment Script"
echo "======================================================"
echo ""

# Check if node and npm are installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm first."
    exit 1
fi

echo "✅ Node.js $(node --version) detected"
echo "✅ npm $(npm --version) detected"
echo ""

# Step 1: Install dependencies
echo "📦 Step 1: Installing dependencies..."
npm install
echo "✅ Dependencies installed"
echo ""

# Step 2: Login to Cloudflare
echo "🔐 Step 2: Login to Cloudflare"
echo "This will open your browser to authenticate with Cloudflare."
read -p "Press Enter to continue..."
npx wrangler login

# Verify login
if npx wrangler whoami &> /dev/null; then
    echo "✅ Successfully logged in to Cloudflare"
else
    echo "❌ Failed to login. Please try again."
    exit 1
fi
echo ""

# Step 3: Create D1 Database
echo "💾 Step 3: Creating D1 Database"
read -p "Do you want to create a new D1 database? (y/n): " create_db

if [ "$create_db" = "y" ] || [ "$create_db" = "Y" ]; then
    echo "Creating D1 database 'links-db'..."
    npx wrangler d1 create links-db
    echo ""
    echo "⚠️  IMPORTANT: Copy the 'database_id' from above and update it in wrangler.toml"
    echo "   Look for: database_id = \"your-database-id-here\""
    echo ""
    read -p "Press Enter after you've updated wrangler.toml..."

    # Initialize schema
    echo "Initializing database schema..."
    npx wrangler d1 execute links-db --remote --file=./src/db/schema.sql
    echo "✅ Database schema created"
else
    echo "⏭️  Skipping D1 database creation"
fi
echo ""

# Step 4: Create KV Namespace
echo "🗃️  Step 4: Creating KV Namespace"
read -p "Do you want to create a new KV namespace? (y/n): " create_kv

if [ "$create_kv" = "y" ] || [ "$create_kv" = "Y" ]; then
    echo "Creating KV namespace 'LINK_CACHE'..."
    npx wrangler kv namespace create LINK_CACHE
    echo ""
    echo "⚠️  IMPORTANT: Copy the 'id' from above and update it in wrangler.toml"
    echo "   Look for: id = \"your-kv-namespace-id-here\""
    echo ""
    read -p "Press Enter after you've updated wrangler.toml..."
else
    echo "⏭️  Skipping KV namespace creation"
fi
echo ""

# Step 5: Verify configuration
echo "🔍 Step 5: Verifying configuration"
echo "Please verify your wrangler.toml configuration:"
echo ""
echo "D1 Database:"
grep -A 2 "database_name = \"links-db\"" wrangler.toml || echo "⚠️  D1 database not configured"
echo ""
echo "KV Namespace:"
grep -A 1 "binding = \"LINK_CACHE\"" wrangler.toml || echo "⚠️  KV namespace not configured"
echo ""
echo "Environment Variables:"
grep -A 3 "\[vars\]" wrangler.toml
echo ""
read -p "Does the configuration look correct? (y/n): " config_ok

if [ "$config_ok" != "y" ] && [ "$config_ok" != "Y" ]; then
    echo "⚠️  Please update wrangler.toml and run this script again."
    exit 1
fi
echo ""

# Step 6: Deploy
echo "🚀 Step 6: Deploying to Cloudflare"
read -p "Ready to deploy? (y/n): " deploy_ok

if [ "$deploy_ok" = "y" ] || [ "$deploy_ok" = "Y" ]; then
    npm run deploy
    echo ""
    echo "✅ Deployment complete!"
    echo ""
    echo "📝 Next steps:"
    echo "1. Copy your worker URL from above"
    echo "2. Update BASE_URL in wrangler.toml"
    echo "3. Run 'npm run deploy' again to update the BASE_URL"
    echo ""
    echo "🧪 Test your worker:"
    echo "   curl https://your-worker.workers.dev/api/health"
else
    echo "⏭️  Deployment cancelled"
fi
echo ""

echo "✨ All done! Check DEPLOYMENT.md for more details."
