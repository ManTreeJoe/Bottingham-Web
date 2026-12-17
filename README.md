# Bottingham Web

The beta landing page lives at https://bottingham.com/. The interactive sample village lives at /demo/. Both use the same artwork. Nothing on this site signs in, stores a mailing list or connects to a local installation.

## Deployment

Cloudflare Workers Builds tracks main on ManTreeJoe/Bottingham-Web and deploys with `npx wrangler deploy`. The four custom domains are declared in wrangler.jsonc. Cloudflare issues TLS certificates when it attaches each hostname. The build identity needs access to these zones. Do not put credentials in the repo.

Run `node --test entry.test.mjs` and `npx wrangler deploy --dry-run` before publishing. Run `npx wrangler dev` locally to exercise document routing and the static asset binding. Verify both themes, narrow screens, /demo/#village and offline relaunch. Bump the cache version in public/sw.js for each asset change.

## Hosted service boundary

The .work domain is reserved for a future optional service. For now its document routes and both www aliases issue temporary redirects to .com. Redirects discard query strings. Static assets remain on the CDN. There is no database, AI runtime, account system, file upload or billing infrastructure here.

When the local release has repeat use, test hosting on a separate staging Worker and hostname with synthetic data. Budget and gate storage per tenant, require explicit project pairing, test isolation and restore, and make local export and deletion work before inviting testers. Separate production cookies, credentials and caches from the demo. Remove .work routes here only when the replacement service is ready. Never copy desktop sessions or local configuration into public/.
