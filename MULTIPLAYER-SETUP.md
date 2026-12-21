# Faris Cinema online server

The game client uses the Worker URL https://faris-cinema-online.farisyasser022.workers.dev

## Deploy the multiplayer server
This is separate from the static Pages website. The Worker needs a SQLite-backed Durable Object binding.

Recommended deployment (Wrangler):
1. Install Node.js and Wrangler.
2. In this folder run: npm install -D wrangler
3. Authenticate: npx wrangler login
4. Deploy: npx wrangler deploy

The included wrangler.toml creates the Durable Object binding and first SQLite migration. The Worker URL must match the API constant in index.html. If your Cloudflare workers.dev subdomain is different, update that constant before publishing the game.

Health check: open /health on the Worker URL; it should return {"ok":true}.
