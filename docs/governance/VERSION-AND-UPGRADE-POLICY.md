# Version and Upgrade Policy

1. **Latest stable *compatible*, not latest.** Upgrade only when it fixes a security advisory, unlocks a needed capability, or is required by a peer.
2. **Verify before upgrading:** `npm view <pkg> version peerDependencies`, the changelog/migration guide, Workers runtime compatibility, and the license.
3. **Upgrade in isolation:** one dependency family per commit, then `npm run verify` (typecheck + tests + build) and a local `wrangler pages dev` smoke test.
4. **Pin compatibility-sensitive pairs:** `wrangler` ↔ `@cloudflare/workers-types` (wrangler 4.169 needs workers-types v5); `@hono/vite-cloudflare-pages` ↔ `vite`.
5. **Record every decision** in the table below.

## Decisions (2026-11-29)
| Package | From | To | Reason |
|---|---|---|---|
| vitest | 2.1.9 | 5.1.2 | Cleared 6 dev-only advisories (1 critical `tinypool`, 1 high `vite`, moderate `esbuild`). Tests passed unchanged. |
| @cloudflare/workers-types | — | 5.20261129.1 | Peer requirement of wrangler 4.169.1 |
| wrangler | — | 4.169.1 | Current stable |
| vite | — | 6.4.6 (latest 8.4.0) | HOLD: `@hono/vite-cloudflare-pages` 0.4.3 is proven on 6.x; evaluate 7/8 separately |
| typescript | 5.9.3 | HOLD (latest 7.0.2) | Major release; no required feature; revisit after ecosystem catches up |
| @modelcontextprotocol/sdk | — | 1.32.2 | Stable v1 line with Web-standard transport; v2 split packages (`@modelcontextprotocol/server` 2.4.0) evaluated later (ADR 0004) |
| zod | — | 4.6.7 | ≥4.5 recommended by Cloudflare for memory |

## Review cadence
Monthly or when an advisory appears: `npm outdated`, `npm audit`, then apply this policy.
