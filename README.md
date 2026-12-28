# Ship It Shop — Vercel Agent Foundations Certification

A Next.js e-commerce app built for the [Vercel Agent Foundations Certification](https://ship-sf-agent-foundations-docs.vercel.app/docs). The storefront brand is **Ship It Shop**, backed by the live Vercel Swag Store API.

**Live demo:** [https://vercel-certification-shop-rho.vercel.app](https://vercel-certification-shop-rho.vercel.app) (Store Admin Agent at [`/admin`](https://vercel-certification-shop-rho.vercel.app/admin))

The repo has three layers:

1. **Storefront** — products, search, product pages, cart, promotions, and categories, backed by the live Vercel Swag Store API. Reads happen in Server Components and mutations go through Server Actions, so `BYPASS_SECRET` never reaches the client.
2. **Shopping agent** — customer-facing AI SDK agent in the storefront chat panel (`lib/agent.ts`, `lib/workflows/chat-flow.ts`, `lib/workflows/return-flow.ts`, `/api/chat`, `/api/chat/[id]/stream`). Supports catalog search with pagination, category discovery, product details with live stock, active promotions, non-blocking durable order returns, Generative UI product cards, and stream recovery after refresh.
3. **Store admin agent (`/admin`)** — employee-facing, isolated AI SDK agent (`lib/workflows/admin-chat-flow.ts`, `lib/sandbox.ts`, `/api/admin/chat`). Provides read-only back-office tools (support tickets, returns history, inventory stock, sales analytics) plus catalog context, isolated computation via `bash` in a persistent Vercel Sandbox (`admin-agent-sandbox`), and persistent memory stored in `/vercel/sandbox/memories.md` across conversations.

## Tech stack

- **Next.js 16** (App Router) with **React 19**
- **TypeScript** (`strict`), `@/*` path alias → project root
- **Tailwind CSS v4** + **shadcn/ui** (new-york style); `lucide-react` icons
- **AI SDK 7** (`ai`, `@ai-sdk/react`, `@ai-sdk/workflow`), **Vercel Workflows** (`workflow`), and **Vercel Sandbox** (`@vercel/sandbox`) pre-installed for the workshop chapters
- **pnpm >= 11** (see `package.json` and `pnpm-lock.yaml`)

## Getting started

Prerequisites: Node.js 22+ (Node.js 24+ if continuing to the Eve chapters) and [pnpm](https://pnpm.io) >= 11.

```bash
pnpm install
cp .env.example .env.local   # then fill in BYPASS_SECRET
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

The storefront only needs `BYPASS_SECRET` to run. Once you start the agent chapters, link the project with `vercel link && vercel env pull` (recommended, uses Vercel OIDC) or set `AI_GATEWAY_API_KEY` in `.env.local`.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `BYPASS_SECRET` | Yes | Vercel deployment-protection bypass secret. Sent as the `x-vercel-protection-bypass` header (and query param) on every Swag Store API call. Server-only — never give it a `NEXT_PUBLIC_` prefix. |
| `API_BASE_URL` | No | Override the backend API base URL. Defaults to `https://vercel-agentic-swag-store-api.vercel.app/api`. |
| `AI_GATEWAY_API_KEY` | Optional (local) | Vercel AI Gateway API key. Not needed when linked to a Vercel project via `vercel link` / OIDC. |
| `NEXT_PUBLIC_SITE_URL` | No | Public site URL used for metadata. Defaults to `http://localhost:3000`. |

`.env.local` is gitignored; `.env.example` is the redacted template.

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the dev server on http://localhost:3000 |
| `pnpm build` | Production build |
| `pnpm start` | Serve the production build |

There is no test framework configured.

## Project structure

```
app/
  (store)/                 # storefront route group
    page.tsx               # / — home (force-static, revalidate 60)
    search/                # /search — dynamic, reads ?q & ?category
    products/[param]/      # /products/:idOrSlug — SSG product detail
  admin/                   # /admin dashboard + /admin/login (demo auth)
  api/
    chat/route.ts          # customer shopping agent (durable workflow stream)
    chat/[id]/stream/      # shopping agent stream resume endpoint
    admin/chat/route.ts    # admin agent chat (cookie-gated, durable workflow stream)
  layout.tsx               # synchronous root layout (keeps routes statically renderable)
lib/
  api.ts                   # typed fetch wrapper for the Swag Store API (server-only)
  types.ts                 # shared API/domain types
  format.ts                # formatPrice() — API prices are integer cents
  cart-token.ts            # httpOnly cart_token cookie helpers
  cart-actions.ts          # 'use server' cart mutations (updateTag('cart'))
  admin-auth.ts            # demo admin auth constants
  admin-actions.ts         # 'use server' admin login/logout
  agent.ts                 # shopping agent model, instructions, and UIMessage types
  tools.ts                 # durable ("use step") shopping, back-office, and sandbox tools
  sandbox.ts               # named persistent Vercel Sandbox helper (admin-agent-sandbox)
  workflows/               # chatFlow, returnFlow, adminChatFlow, reportRunFailure
components/
  cart-*.tsx               # cart provider, button, and sheet (client)
  agent-*.tsx, admin-agent-chat.tsx, ai-elements/   # chat UIs + Generative UI product cards
  header, footer, product-*, promo-banner, category-showcase, ...
```

## How it works

### Storefront & data layer

`lib/api.ts` is a typed `fetch` wrapper that talks to the live Swag Store API and injects the `BYPASS_SECRET`. It's server-only by convention. Read endpoints use ISR (`next: { revalidate: 300, tags: [...] }`); stock checks and all cart endpoints use `cache: 'no-store'`. Cart mutations run as Server Actions and call `revalidateTag('cart')`.

The cart UUID issued by the API is stored in an `httpOnly` `cart_token` cookie (`lib/cart-token.ts`). `components/cart-provider.tsx` hydrates the cart on the client at mount and uses `useOptimistic` for snappy updates, so the root layout can stay synchronous and routes can render statically.

Render modes: `/` is **static** (`force-static`, `revalidate = 60`), `/products/[param]` is **SSG** (`generateStaticParams` + `generateMetadata`), and `/search` is **dynamic** (it reads `searchParams`).

### Agents & Admin

- **Shopping agent** runs inside durable Vercel Workflows (`chatFlow` and non-blocking `returnFlow`) with `WorkflowChatTransport` stream recovery via `/api/chat/[id]/stream`. Product lookups (`searchProducts`, `getProductDetails`) render as Generative UI cards (`AgentProductList`, `AgentProductCard`).
- **Store admin agent (`/admin`)** is gated behind `/admin/login` with an `httpOnly` demo cookie (`lib/admin-actions.ts`, `proxy.ts`), and `POST /api/admin/chat` enforces the same cookie check (`401 Unauthorized` when unauthenticated). It runs `adminChatFlow` with read-only back-office tools, a persistent Vercel Sandbox (`admin-agent-sandbox`) for Python/bash computation, and persistent memory read from `/vercel/sandbox/memories.md` at the start of every run.

## Deployment

Deploys to [Vercel](https://vercel.com). In the project's environment variables set `BYPASS_SECRET` (and `AI_GATEWAY_API_KEY` if you are using a provided key instead of Vercel OIDC). `images.remotePatterns` in `next.config.mjs` is whitelisted for the Vercel Blob hosts the API serves product images from — add hostnames there if the API starts returning images from a new domain.
