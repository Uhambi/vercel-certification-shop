<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Commands

Package manager is **pnpm >= 11** (see `package.json` and `pnpm-lock.yaml`).

- `pnpm dev` — start the Next.js dev server on http://localhost:3000
- `pnpm build` — production build
- `pnpm start` — serve the production build

There is no test framework wired up.

## Stack

- **Next.js 16** App Router with **React 19**
- **TypeScript** with `strict: true`, `@/*` path alias maps to the project root
- **Tailwind CSS v4** (PostCSS plugin); theme tokens are CSS variables defined in `app/globals.css`
- **shadcn/ui** (new-york style, neutral base) — components live in `components/ui/`, generator config in `components.json`. Use `cn()` from `lib/utils.ts` for class merging
- **AI SDK 7** (`ai`, `@ai-sdk/react`, `@ai-sdk/workflow`), **Vercel Workflows** (`workflow`), and **Vercel Sandbox** (`@vercel/sandbox`) are pre-installed for the workshop chapters
- **lucide-react** for icons

## Environment

`.env.local` (gitignored) holds:

- `BYPASS_SECRET` — required. Sent as the `x-vercel-protection-bypass` header on every API call. Must never be exposed to the client (no `NEXT_PUBLIC_` prefix).
- `API_BASE_URL` — optional. Defaults to `https://vercel-agentic-swag-store-api.vercel.app/api` in `lib/api.ts`.
- `VERCEL_OIDC_TOKEN` — written by `vercel env pull`; authenticates AI Gateway model calls. It expires: re-run `vercel env pull` when model calls start failing auth. `AI_GATEWAY_API_KEY` is the alternative when the project is not linked.
- `NEXT_PUBLIC_SITE_URL` — optional. Public site URL for metadata; defaults to `http://localhost:3000`.

`.env.example` is the redacted template for new developers.

## Architecture

The storefront brand is **Ship It Shop** (metadata, header, homepage copy). The store is backed by the live **Vercel Swag Store API** (no local product/cart database). The protection-bypass secret stays server-side: every API read happens in a Server Component or Server Action, every cart mutation goes through a Server Action, and the cart token cookie is `httpOnly`.

### Data layer (`lib/`)

- `lib/types.ts` — pure type module re-exporting the API schemas (`Product`, `CartWithProducts`, `CartItemWithProduct`, `Promotion`, `Category`, `StockInfo`, `StoreConfig`). Both server and client modules import from here. Also exports the `CATEGORY_SLUGS` const tuple used by the category filter.
- `lib/api.ts` — typed `fetch` wrapper. Functions: `getProducts`, `getProductById`, `getProductStock`, `getCategories`, `getPromotion`, `getStoreConfig`, `cartCreate`, `cartGet`, `cartAdd`, `cartUpdate`, `cartRemove`; orders and returns: `getOrder`, `createReturn`, `notifyReturnInProcess`, `preauthorizeRefund`; back-office reads for the admin agent: `getBackOfficeReturns`, `getBackOfficeSupportTickets`, `getBackOfficeStock`, `getBackOfficeSales` (return `{ data, meta }`, `cache: 'no-store'`). Build agent tools on these helpers. **Server-only** by convention (reads `process.env.BYPASS_SECRET`). Throws `ApiRequestError` on non-200/`success:false` responses.
- `lib/cart-token.ts` — `getOrCreateCartToken()`/`getCartToken()`/`clearCartToken()` using `next/headers`. Stores the API-issued cart UUID in an `httpOnly` cookie `cart_token` with a 30-day max-age.
- `lib/cart-actions.ts` — `'use server'` actions: `getCartAction`, `addToCartAction`, `updateCartItemAction`, `removeCartItemAction`, `getProductStockAction`. Each cart mutation calls the API and `updateTag('cart')`. The first add lazily creates the cart on the server.
- `lib/format.ts` — `formatPrice(cents, currency)` using `Intl.NumberFormat`. **API prices are integers in cents**, so always pass them through this helper.
- `components/cart-provider.tsx` — Client `CartProvider` that hydrates the cart on mount by calling `getCartAction()` (so the layout can stay synchronous and routes can be statically rendered). Mutations dispatch through Server Actions inside `startTransition`, with `useOptimistic` for snappy UI.

### Caching strategy

Classic App Router (Cache Components / `'use cache'` are intentionally **not** used).

- Read endpoints (`getProducts`, `getProductById`, `getCategories`, `getPromotion`, `getStoreConfig`) pass `next: { revalidate: 300, tags: [...] }` to `fetch`. Tags: `products`, `product:{id}`, `categories`, `promotion`, `store-config`.
- `getProductStock` uses `cache: 'no-store'` so the indicator reflects live inventory.
- All cart endpoints use `cache: 'no-store'`. Mutations call `updateTag('cart')`, primarily for navigation re-renders — same-page UI relies on the action's return value + `useOptimistic`.

### Routes (App Router)

- `/` (`app/(store)/page.tsx`) — **Static** (`○`, `force-static` + `revalidate = 60`). Synchronous parent component renders three siblings (`<PromoBanner />`, `<FeaturedProducts />`, `<CategoryShowcase />`) so async children fan out in parallel. Each handles its own data fetch.
- `/search` (`app/(store)/search/page.tsx`) — **Dynamic** (`ƒ`, by necessity — uses `searchParams`). Reads `q` and `category`, fetches categories + products in parallel via `Promise.all`, and renders results inline (no `Suspense`). Loading feedback is a spinner inside `<SearchForm />` driven by `useTransition`.
- `app/(store)/search/search-form.tsx` — Client. `next/form` `<Form>` for the no-JS fallback, debounced 300ms `router.replace` wrapped in `startTransition` once `q.length >= 3` (or back to empty), `<Select>` from shadcn for the category dropdown.
- `/products/[param]` (`app/(store)/products/[param]/page.tsx`) — **SSG** (`●`). The `param` accepts both product **id** and **slug** (the API resolves either). `generateStaticParams` enumerates products via `getProducts({ limit: 100 })`; `generateMetadata` builds title, description, and `openGraph`/`twitter` cards using `product.images`. The page renders product image, name, price, description server-side; the only client island is `<ProductPurchase />`.
- `app/(store)/products/[param]/product-purchase.tsx` — Client. Stock + qty selector + Add-to-Cart. Fetches stock on mount via `getProductStockAction`, polls every 30s. Initial render shows "Checking availability…" until the action resolves; this is the cost of keeping the product page statically renderable.
- `app/(store)/products/[param]/related-products.tsx` — Server, async. `getProducts({ category, limit: 8 })`, filters out the current product, slices to 4.

### Layout

Both layouts are **synchronous** so they don't opt routes out of static rendering.

- `app/layout.tsx` — root shell: `metadataBase`, `title.template`, root `openGraph`/`twitter` defaults, fonts, and `@vercel/analytics`.
- `app/(store)/layout.tsx` — storefront chrome: `<CartProvider>` (no initial cart prop; provider hydrates client-side), `<Header />` (server; contains `<CartButton />` and `<AgentButton />`, both client), `<Footer />`, `<CartSheet />`, and the shopping-agent chat panel (`<AgentSidebar />` hosting `agent-chat.tsx`, wrapped in `<AgentChatProvider />`, which owns the AI SDK `Chat` instance so the conversation survives the mobile sheet unmounting and route navigation; plus `<AgentPanelSync />`, which syncs the panel's open state with the `?chat` URL param) inside shadcn's `SidebarProvider`.

### Admin (`/admin`)

- `app/admin/page.tsx` hosts the store-admin agent chat (`components/admin-agent-chat.tsx`); sign-in lives at `app/admin/login/`.
- `proxy.ts` gates `/admin/:path*` (except `/admin/login`) with a demo cookie; the password and cookie name live in `lib/admin-auth.ts`, login/logout server actions in `lib/admin-actions.ts`. Demo-grade auth: keep it working, and keep the password out of client code, tool results, and chat messages.

### Agents & workflows

Both isolated AI SDK agents are implemented on top of Vercel Workflows (`"use workflow"` / `"use step"`):
- **Shopping agent**: `lib/agent.ts`, `lib/tools.ts` (`searchProducts`, `getAllCategories`, `getProductDetails`, `getCurrentPromotion`, `returnOrder`), `lib/workflows/{chat-flow,return-flow,report-run-failure}.ts`, routes `app/api/chat` and `app/api/chat/[id]/stream`, and UI in `components/agent-chat.tsx` (`AgentProductList`, `AgentProductCard`, `AgentChatProvider`).
- **Store admin agent (`/admin`)**: `lib/tools.ts` (`getSupportTickets`, `getReturnsHistory`, `getInventoryStock`, `getSalesAnalytics`, `bash`, plus catalog tools), `lib/sandbox.ts` (`admin-agent-sandbox`), `lib/workflows/admin-chat-flow.ts` (reads `/vercel/sandbox/memories.md` via `readMemories`), cookie-gated route `app/api/admin/chat`, and UI in `components/admin-agent-chat.tsx`.

### Client / server split

Client components are kept minimal — only where state, effects, or browser APIs are required:
- `cart-provider.tsx`, `cart-button.tsx`, `cart-sheet.tsx` (cart state + UI)
- `app/(store)/products/[param]/product-purchase.tsx` (stock polling, qty, add-to-cart)
- `app/(store)/search/search-form.tsx` (input state + URL sync)
- `agent-button.tsx`, `agent-sidebar.tsx`, `agent-panel-sync.tsx`, `agent-chat-provider.tsx`, `agent-chat.tsx`, `admin-agent-chat.tsx` (agent chat UI)
- `app/admin/login/login-form.tsx`

Everything else (`Header`, `Footer`, `ProductCard`, `ProductGrid`, `PromoBanner`, `CategoryShowcase`, `RelatedProducts`, every page) is a Server Component.

### Configuration quirks

- `next.config.mjs` whitelists `images.remotePatterns` for `**.public.blob.vercel-storage.com` and `**.vercel-storage.com` (where API product images live); add hostnames here if the API ever returns images from a new domain.
- `@vercel/analytics` only mounts when `NODE_ENV === 'production'` (see `app/layout.tsx`).
- The repo is linked to v0 (`https://v0.app/chat/projects/prj_X7UGePkFlLC33RuxWiTZySFDcSzO`); merges to `main` auto-deploy via Vercel. v0 may push commits directly. When deploying, set `BYPASS_SECRET` in the Vercel project's environment variables.
- The root layout is intentionally synchronous so it doesn't opt routes out of static. `pnpm build` should report `/` as `○` (Static), `/products/[param]` as `●` (SSG), and `/search` as `ƒ` (Dynamic). If you ever convert the layout to `async function` and `await` something that uses `cookies()`/`headers()`/`searchParams`, you will silently switch every route back to dynamic — verify the build output after layout changes.
