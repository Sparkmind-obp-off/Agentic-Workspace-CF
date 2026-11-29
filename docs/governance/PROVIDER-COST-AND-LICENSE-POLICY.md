# Provider Cost and License Policy

| Provider | Cost class (verified 2026-11-29) | Enabled | Owner approval needed |
|---|---|---|---|
| Cloudflare Workers/Pages | Free tier (100k req/day, 10 ms CPU) — over-limit returns errors, no auto-billing on Free | ✅ | Only to upgrade plan |
| Cloudflare D1 | Free tier (5M reads, 100k writes/day, 5 GB, 10 DBs) — over-limit fails queries | ✅ | Only to upgrade plan |
| LangSmith Developer | $0, 5k traces/mo, then pay-as-you-go | ❌ | Yes (PAYG billing risk) |
| LangSmith Plus / Agent Server | $39/seat/mo + LSU usage | ❌ | **Yes** |
| Workers AI | Daily free allocation then usage | ❌ | Yes |
| ChatGPT Business/Enterprise (for custom MCP) | Paid | n/a | Not a dev prerequisite |

Rules
1. Classify every provider as free / free tier then usage / paid / UNVERIFIED before integrating.
2. Never enable billing, PAYG overage, or prepaid credits without explicit owner approval in writing.
3. Every paid capability must have a zero-cost fallback (here: the echo runtime keeps the control plane testable).
4. Licenses: all runtime libraries are MIT. Apache-2.0 / MIT OR Apache-2.0 tooling is acceptable. Reject AGPL/SSPL dependencies for the Worker bundle unless approved.
5. Re-verify pricing before any production traffic increase; pricing pages change.
