# BundleFlex – Quantity Breaks & Bundles

**Developer:** Techievolve  
**Project:** `bundle-flex`  
**Release status:** Development / pre-production  
**Documentation updated:** December 4, 2026

BundleFlex is an embedded Shopify application for configurable quantity breaks, mix-and-match variants of the same product, fixed box quantities and bundle discounts. Merchants manage global rules, individual product rules and storefront appearance in Shopify Admin. Shopify metafields hold the configuration; Shopify Functions calculate eligible discounts at checkout.

> This README consolidates the delivered source overlays through the multi-option selector update. It is not a certification of production readiness. The complete local CLI-generated project, dependency lockfile and production configuration were not supplied for inspection.

## Contents

1. [Features](#features)
2. [Architecture](#architecture)
3. [Project structure](#project-structure)
4. [Local installation](#local-installation)
5. [Merchant configuration](#merchant-configuration)
6. [Pricing and cart behavior](#pricing-and-cart-behavior)
7. [Data and permissions](#data-and-permissions)
8. [Testing and troubleshooting](#testing-and-troubleshooting)
9. [Production deployment](#production-deployment)
10. [App Store readiness](#app-store-readiness)

## Features

| Area | Current source implementation |
| --- | --- |
| Admin | Embedded global/product settings, add/remove/reorder options, JSON import/export |
| Product settings | Native Admin Block; Disabled, Global Break, Manual Break |
| Quantity pricing | Percentage discounts and fixed bundle prices |
| Box quantity | Configured units per box row, multiple variant selection rows |
| Storefront | Responsive quantity buttons, separate dropdowns for actual Shopify option names, selected item prices and total |
| Availability | Dependent option selections, unavailable combinations disabled, default variant support |
| Appearance | Shop-wide colors, button text, headings, labels and status messages |
| Purchase | Inline Add to Cart and Buy Now; native controls hidden after successful widget initialization |
| Cart | Native cart API, compatible drawer integration, bundle-specific group removal and box quantity UI locking |
| Cart styling | Bundle group accents and backgrounds; no repeated bundle badges |
| Orders | Private readable line-item properties; legacy metadata support; compact order summary block |

The cart adapter is theme-dependent. The app does not provide a universal cart replacement, cross-product bundles, server-side quantity locking, subscription integration, billing or analytics in the delivered source.

## Architecture

```mermaid
flowchart TD
    A[Embedded React Router admin] --> B[Shopify Admin GraphQL API]
    A --> S[Prisma session storage]
    P[Product Admin Block] --> B
    B --> M[Shop and product JSON metafields]
    M --> W[Theme App Extension]
    M --> F[Discount Function]
    W --> C[Shopify Ajax Cart API]
    C --> K[Native cart and checkout]
    F --> K
    K --> O[Order line-item properties]
    O --> R[Order Summary Admin Block]
```

Shopify hosts deployed extensions and Functions. The embedded React Router server requires a permanent external HTTPS hosting environment. The storefront widget and cart adapter run in the browser. No separate product or order database is needed for the current bundle functionality.

## Project structure

Expected merged project (CLI-generated filenames and supporting files may differ):

```text
bundle-flex/
├── app/
│   ├── routes/
│   │   ├── app.tsx                  # Existing authenticated layout/navigation
│   │   ├── app._index.tsx            # Existing home route
│   │   ├── app.bundleflex.jsx        # Global and product rules
│   │   └── app.appearance.jsx        # Appearance settings
│   ├── db.server.ts
│   ├── shopify.server.ts
│   ├── routes.ts
│   └── root.tsx
├── extensions/
│   ├── bundleflex-widget/
│   │   ├── assets/
│   │   │   ├── bundleflex.js
│   │   │   ├── bundleflex.css
│   │   │   ├── bundleflex-cart.js
│   │   │   └── bundleflex-cart.css
│   │   ├── blocks/
│   │   │   ├── bundleflex.liquid
│   │   │   └── bundleflex-cart.liquid
│   │   ├── locales/en.default.json
│   │   └── shopify.extension.toml
│   ├── bundleflex-discount/
│   │   ├── src/
│   │   │   ├── cart_lines_discounts_generate_run.js
│   │   │   └── cart_lines_discounts_generate_run.graphql
│   │   ├── schema.graphql
│   │   ├── package.json
│   │   └── shopify.extension.toml
│   ├── bundleflex-product-settings/
│   │   ├── src/BlockExtension.jsx
│   │   ├── locales/en.default.json
│   │   ├── package.json
│   │   ├── tsconfig.json              # Retain generated JSX configuration
│   │   └── shopify.extension.toml
│   └── bundleflex-order-summary/
│       ├── src/BlockExtension.jsx
│       ├── locales/en.default.json
│       ├── package.json
│       ├── tsconfig.json
│       └── shopify.extension.toml
├── prisma/
│   ├── migrations/
│   └── schema.prisma
├── public/
├── tests/discount.test.mjs
├── package.json
├── shopify.app.toml
├── vite.config.ts
└── README.md
```

### Extension responsibilities

| Extension | Target / role |
| --- | --- |
| `bundleflex-widget` | Product theme app block (`section`) and cart app embed (`body`) |
| `bundleflex-discount` | `cart.lines.discounts.generate.run` |
| `bundleflex-product-settings` | `admin.product-details.block.render` |
| `bundleflex-order-summary` | `admin.order-details.block.render` |

No additional order details extension is required. Keep each generated extension UID unique and unchanged.

## Local installation

### Prerequisites

- Shopify developer account and development store.
- Node.js version supported by the installed Shopify CLI and React Router template; Git and npm (or the project's existing package manager).
- Shopify CLI: `npm install -g @shopify/cli@latest`.
- A development theme supporting app blocks and app embeds. Dawn-style cart layouts are the initial compatibility target.

### Existing project

Do not initialize a second app if BundleFlex already exists. Back up the project or commit changes before applying updates. Merge files, never delete entire extension directories. Retain CLI-generated configuration, schema, entrypoints, UIDs, locales and package lockfile.

The latest source ownership across delivered archives is:

| Files | Latest relevant archive |
| --- | --- |
| Main rules route and product Admin Block | `bundleflex-responsive-update.zip` |
| Discount JS, GraphQL and tests | `bundleflex-complete-update.zip` |
| Cart JS/CSS | `bundleflex-complete-update.zip` |
| Cart app embed Liquid | `bundleflex-responsive-update.zip` |
| Order summary configuration and tsconfig | `bundleflex-order-render-fix.zip` |
| Order summary source | `bundleflex-compact-order-update.zip` |
| Appearance route | `bundleflex-appearance-update.zip` |
| Product widget JS/CSS/Liquid | `bundleflex-multi-option-update.zip` |

These are overlays, not standalone apps. Reconcile local customizations before copying. Do not reapply older full overlays over newer files.

### New development environment

```sh
shopify app init
```

Choose the React Router app template and name the app BundleFlex. Generate the discount and Admin Block extensions using `shopify app generate extension`. For the discount extension, use handle `bundleflex-discount`; retain its generated schema, entrypoint and target configuration. Generate the two Admin Blocks with the targets listed above. Merge the relevant custom source files. Use the generated API versions and matching dependencies; the user's existing Admin Block configuration uses `2026-07`.

In the authenticated app layout, add navigation links inside the existing navigation component:

```jsx
<s-link href="/app/bundleflex">BundleFlex</s-link>
<s-link href="/app/appearance">Appearance Settings</s-link>
```

Ensure routes are registered if the local template uses explicit routing. Install and build from the project root:

```sh
npm install
npm run setup  # Only if defined in package.json
shopify app build
shopify app dev
```

Select the development store and approve permissions. Keep the CLI running while testing the development preview.

## Merchant configuration

1. Open **Apps → BundleFlex → BundleFlex**. Configure global rules and enable the global master switch. Save.
2. Open a product in Shopify Admin and add/pin the BundleFlex product settings block. Alternatively, choose the product from the central dashboard. Select Global Break or Manual Break and save.
3. In the central dashboard, create the automatic discount once after the Function is registered. Verify it is active in Shopify Discounts. Avoid duplicate automatic discounts.
4. In **Online Store → Themes → Customize → Products → Default product**, add the BundleFlex app block to the product information section. Save the relevant product templates.
5. Under **App embeds**, enable **BundleFlex cart support** and save. Enable the theme's native cart drawer if desired and supported.
6. Open **Appearance Settings**, customize colors and text, and save. Reset to defaults also requires saving.
7. Add/pin **BundleFlex – Order Summary** on an order details page after order permissions are configured.

### Activation matrix

| Master switch | Product mode | Result |
| --- | --- | --- |
| Off | Any | Native Shopify purchase controls; no BundleFlex discount |
| On | Missing, invalid or Disabled | Native Shopify purchase controls; no BundleFlex discount |
| On | Global Break | Global options, if valid and nonempty |
| On | Manual Break | Product-specific options, if valid and nonempty |

Products are opt-in by default. Existing explicit settings are not automatically changed. A failed widget initialization should leave native purchasing controls available.

### Quantity option fields

| Field | Purpose |
| --- | --- |
| Title | Customer-facing option label |
| Quantity | Units for the offer or per box row |
| Discount type | `percent` or `fixed_bundle` |
| Discount value | Percentage or fixed price per bundle/box |
| Preselect | Initial option selection |
| Show unit price | Display unit pricing where supported |
| Box quantity | Treat each selection row as a fixed quantity box |
| Variation option fields | Number of box selection rows |
| Description enabled / description | Optional plain-text description |

Example: quantity 5, Box Quantity enabled, 2 variation rows means two selected boxes, five units each, ten units total. Normal quantity 3 means three one-unit selections. Identical variants may be aggregated within the same bundle.

Option ordering is saved in array order. **Do not reorder or edit active rules in production until stable rule IDs/versioning are implemented**, because existing cart items reference an array index.

### Appearance

The appearance page stores selected-option, Add to Cart and Buy Now background/text colors plus quantity heading, Item/Box labels, variant placeholder, Total label, button text, incomplete-selection, loading and success messages. Colors use six-digit hexadecimal values. Defaults are red `#e8003d`, black `#171717` and white `#ffffff`. The widget displays only variant names in selection fields; selected item/box prices appear beside their headers. Separate option labels follow actual Shopify product option names.

## Pricing and cart behavior

- A percentage discount is applied to eligible cart lines by Shopify Functions. A fixed bundle price is converted to an equivalent percentage; for boxes the fixed target is per box row. Currency conversion and rounding may cause small differences. A discount never increases the price.
- The Function uses stored product/global rules and verifies the total quantity for a group. It does not trust a customer-supplied discount value. Incomplete groups lose the discount; this is not a checkout validation rule.
- Individual selection prices are catalog prices before bundle discounts. The displayed Total is a preview; Shopify checkout is authoritative.
- Add to Cart uses Shopify's locale-aware Ajax Cart API and opens a compatible enabled drawer; otherwise cart-page fallback may occur.
- Buy Now adds the bundle and proceeds to checkout, including existing cart items.
- Bundle IDs distinguish separate purchases. Removing a bundle item through supported cart controls removes its associated group; unrelated products are unaffected.
- Box quantity controls are locked in compatible storefront cart layouts. Existing invalid quantities may require removal/re-addition. This is a UI restriction, not server-side protection.
- Group styling does not reorder or merge cart rows. Native regular product controls are preserved. Noncontiguous groups may not appear as one continuous visual card.
- Native Shopify purchasing, cart and checkout remain the underlying system. No global cart API override is intended.

## Data and permissions

### Metafields

| Owner | Namespace | Key | Type | Data |
| --- | --- | --- | --- | --- |
| Shop | `techievolve_qb` | `global` | JSON | `{enabled, rules}` |
| Product | `techievolve_qb` | `rules` | JSON | `{mode, rules}` |
| Shop | `techievolve_qb` | `appearance` | JSON | Appearance configuration |

Example product configuration:

```json
{"mode":"manual","rules":[{"title":"5pc Box","qty":5,"discount_type":"percent","discount_value":10,"preselect":true,"unit_display":false,"box_quantity":true,"box_variation_fields":1,"description_enabled":false,"description":""}]}
```

The rules editor validates quantity (1–100), box rows (1–20), at most 30 rules and valid discount values. Import/export uses JSON; legacy WooCommerce settings may require mapping `global_enabled` to `enabled` and explicitly setting product mode.

### Order metadata

| Current private property | Legacy property | Purpose |
| --- | --- | --- |
| `_Bundle ID` | `_tqb_bundle` | Unique bundle group |
| `_Bundle Rule` | `_tqb_rule` | Zero-based rule index |
| `_Bundle Option` | `_tqb_option` | Option title |
| `_Bundle Type` | `_tqb_type` | Box or Quantity break |
| `_Fixed Box Quantity` | `_tqb_locked_qty` | Expected quantity, boxes only |

Readers support both formats. Existing orders are not rewritten. Private properties are hidden at checkout and require compatible cart templates for storefront privacy. Native Admin order metadata remains visible; the read-only summary block presents grouped quantities, variants, IDs and line-item subtotals, with pagination for large orders. These subtotals are not necessarily final order totals including shipping, taxes or all discounts.

### API scopes

Merge into the existing root `shopify.app.toml` scope list:

```toml
[access_scopes]
scopes = "read_products,write_products,read_discounts,write_discounts,read_orders"
```

Keep other required existing scopes. The Order Summary queries protected order data. Configure the app's protected customer data access in Shopify Dev Dashboard, with the minimum level required for order line items. No customer names, addresses, emails or telephone numbers are needed by this feature. Development access and public distribution approval are separate requirements. Historical access beyond the standard order window requires separate consideration; do not request additional scopes without a justified need.

### Database

Bundle rules and appearance live in each merchant's Shopify store. The current React Router/Prisma architecture requires durable session storage for authentication and tokens. Use SQLite locally; PostgreSQL is recommended for production. Merchant/billing records, webhook deduplication and analytics tables are optional future additions. Do not duplicate customer or order data unnecessarily.

## Testing and troubleshooting

Run the supplied pure JavaScript tests from the project root:

```sh
node --test tests/discount.test.mjs
shopify app build
```

The latest delivered discount package reported 11 tests passing; the multi-option update reported six matching checks. These do not substitute for live Function compilation or end-to-end Shopify testing.

### Acceptance checklist

- [ ] Install on two independent development stores; verify session/configuration isolation.
- [ ] Verify disabled defaults, master switch and explicit Global/Manual modes.
- [ ] Save, reload, import/export, add/remove and reorder rules on both admin screens.
- [ ] Test simple products, one/two/three option products, unavailable combinations and high variant counts.
- [ ] Verify quantity options, multiple box rows, repeated variants, stock limits and mixed prices.
- [ ] Compare preview, cart and checkout totals for percentage and fixed pricing, rounding and Markets currencies.
- [ ] Test native drawer, cart page fallback, Buy Now, ordinary products, mobile and desktop.
- [ ] Remove one group member; verify only associated bundle items are removed.
- [ ] Verify box lock after drawer and cart AJAX refresh; test invalid quantity handling.
- [ ] Verify both legacy and new metadata, private properties and order summary for large orders.
- [ ] Test appearance saving, reset, empty/long labels, custom colors and responsive buttons.
- [ ] Test checkout discount eligibility, direct cart API changes, inventory errors and discount combinations.
- [ ] Verify uninstall/reinstall, revoked permissions, webhook processing and token refresh.

### Common issues

| Symptom | Action |
| --- | --- |
| ENOENT for widget locales | Create `extensions/bundleflex-widget/locales/en.default.json` containing `{}` if missing; preserve existing locale files |
| Widget missing | Check global switch, explicit product mode, nonempty rules, app block placement and browser console |
| Duplicate native controls | Check widget initialization and theme selectors; unsupported themes need an adapter |
| Cart drawer not opening | Enable native drawer in theme settings; verify compatible rendering API and cart embed |
| Box quantity still editable | Enable cart app embed; test fresh cart; inspect private properties and theme row selectors |
| Discount missing | Verify automatic discount is active, group quantities match and product mode is enabled |
| Empty order summary | Check extension target, generated config/dependencies, Preact tsconfig and runtime errors |
| Order object access denied | Configure protected customer data access and `read_orders`; restart/re-authorize |
| Block too tall | Compact pagination helps; Shopify controls host height and wrapping |
| Old metadata shown | Old orders retain original properties; place a fresh test order |
| Changes not visible | Build, restart development preview, hard refresh and verify the correct theme/store |

For cart diagnostics in the storefront console:

```js
fetch((window.Shopify?.routes?.root || '/') + 'cart.js')
  .then(r => r.json())
  .then(c => console.table(c.items.map(i => ({
    title: i.product_title,
    quantity: i.quantity,
    bundle: i.properties?.['_Bundle ID'] || i.properties?._tqb_bundle,
    locked: i.properties?.['_Fixed Box Quantity'] || i.properties?._tqb_locked_qty
  }))));
```

Do not publish logs containing access tokens or personal customer data.

## Production deployment

### Recommended infrastructure

For an initial release, a Linux VPS with 2 vCPU, 4 GB RAM and at least 50 GB SSD is a starting estimate, not a measured capacity requirement. Use a supported Node.js LTS release, PostgreSQL, Nginx, valid TLS, a supervised Node process (systemd or PM2), monitoring and encrypted off-site backups. A managed application platform and managed PostgreSQL are also suitable. Scale from observed traffic and resource usage.

### Migrate session storage from SQLite to PostgreSQL

1. Inspect the installed Prisma version, `prisma/schema.prisma`, session storage adapter and any Prisma configuration file.
2. Back up SQLite and existing session data. Prepare a separate PostgreSQL migration history; SQLite migrations are not portable.
3. Set the datasource provider to `postgresql`. For Prisma versions using schema-based connection URLs, configure `url = env("DATABASE_URL")`. For newer Prisma configurations, follow the installed version's connection configuration instead.
4. Retain the working Session model and adapter compatibility, including refresh-token fields. Plan secure migration or merchant reauthorization rather than blindly copying tokens.
5. Generate and test PostgreSQL migrations in staging; apply reviewed migrations to production with `npx prisma migrate deploy` and generate the Prisma client as required by the installed version.
6. Verify token encryption at rest, store isolation, token refresh and backup/restore before launch.

Example environment variables (placeholders only):

```dotenv
NODE_ENV=production
PORT=3000
SHOPIFY_APP_URL=https://bundleflex.example.com
SHOPIFY_API_KEY=REPLACE_WITH_CLIENT_ID
SHOPIFY_API_SECRET=REPLACE_WITH_CLIENT_SECRET
DATABASE_URL=postgresql://bundleflex_user:REPLACE_WITH_PASSWORD@localhost:5432/bundleflex
```

Set `SCOPES` if required by your template/installation mode. Keep secrets in the hosting environment or secret manager, never Git, Liquid or browser JavaScript. Use TLS for remote database connections, restrict database network access and use least-privilege credentials.

### Deploy the web application and Shopify extensions

- Configure a separate production Shopify app configuration, permanent domain and valid HTTPS certificate. Keep the CLI-generated authentication callbacks; ensure `application_url`, callback URLs and `SHOPIFY_APP_URL` agree.
- Install locked dependencies, generate the Prisma client and build the web server using the actual project scripts. For an npm project with a valid lockfile, a typical sequence is `npm ci`, `npx prisma generate`, `npm run build`.
- Apply reviewed production migrations, then start the web application using its production start script (commonly `npm run start`). Do not use `shopify app dev` as a production server.
- Configure the reverse proxy and process supervisor, verify public HTTPS access, embedded authentication and webhook endpoints. Keep private database and application ports inaccessible externally.
- Select the correct production app configuration and run `shopify app build`, then `shopify app deploy` to publish the Shopify configuration and extension version. This does not upload or host the React Router server.
- Install/test the released version on a suitable test store before submitting it for review. Keep backups and a rollback procedure for web releases, migrations and Shopify app versions.

## App Store readiness

Public distribution is the intended path for an app with Shopify Functions serving multiple merchants. Check current plan and Function eligibility before promising compatibility. The app is not yet ready for unrestricted production installation.

| Launch requirement | Status / action |
| --- | --- |
| Core features | Source delivered; cumulative live regression testing required |
| Stable option IDs | Pending; replace array-index identity with versioned persistent IDs and migrate legacy carts safely |
| Cart/checkout validation | Pending; enforce box quantities and bundle integrity server-side with supported validation functionality, not merely CSS/JS |
| Theme compatibility | Dawn-style adapter implemented; test other supported themes and provide safe fallback |
| Variant/inventory limits | Test combined quantities, backorders, partial add failures and high variant counts; Liquid enumeration is limited |
| Pricing | Verify rounding, multi-currency, tax, subscription/B2B compatibility before making claims |
| Authentication | Audit template configuration, session isolation, expiring offline tokens and refresh behavior |
| Data access | Verify minimal scopes and protected customer data approval for public distribution |
| Privacy webhooks | Verify and implement mandatory compliance handlers if absent |
| Uninstall | Verify session cleanup, discount lifecycle and data-retention handling |
| Security | Audit TLS, encrypted token storage, HMAC verification, CSP, input validation, dependency updates and access controls |
| Hosting/database | Provision and test production environment, monitoring and restore procedure |
| Billing | Choose free or paid model; use Shopify-supported billing for paid apps |
| Listing | Verify name availability, prepare accurate screenshots, pricing, support contact and documentation |
| Policies | Prepare privacy policy, support and applicable terms, retention/deletion policy |
| Review | Submit through Shopify Dev Dashboard only after acceptance checks pass |

### Compliance webhooks

Verify authenticated, idempotent handlers and subscriptions for `customers/data_request`, `customers/redact` and `shop/redact`. Also verify `app/uninstalled` cleanup and relevant scope update behavior. Respond according to Shopify's current webhook requirements. Implement data deletion and access requests according to actual stored data, and avoid logging sensitive payloads. Do not assume that a generated template already satisfies the full requirements.

### Release checklist

- [ ] Production hosting, domain, TLS and durable PostgreSQL configured.
- [ ] Stable IDs and server-side bundle validation implemented and regression tested.
- [ ] All four extensions compiled and tested together with the current API versions.
- [ ] Protected data access and security/compliance checks completed.
- [ ] Public distribution, pricing, listing assets and review instructions prepared.
- [ ] New merchant onboarding and uninstall flow tested.
- [ ] Backup restoration and rollback rehearsed.
- [ ] Shopify App Store review submitted and approval received before claiming availability.

### Official documentation

- [Shopify app deployment](https://shopify.dev/docs/apps/launch/deployment)
- [Deploy to a hosting service](https://shopify.dev/docs/apps/launch/deployment/deploy-to-hosting-service)
- [Deploy app versions](https://shopify.dev/docs/apps/launch/deployment/deploy-app-versions)
- [Protected customer data](https://shopify.dev/docs/apps/launch/protected-customer-data)
- [Expiring offline access tokens](https://shopify.dev/docs/apps/build/security/credentials-and-data/use-expiring-offline-access-tokens)
- [Shopify App Store requirements](https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements)
- [App security checks](https://shopify.dev/docs/apps/build/security/app-security-checks)
- [Build a Discount Function](https://shopify.dev/docs/apps/build/discounts/build-discount-function)
- [Shopify Ajax Cart API](https://shopify.dev/docs/api/ajax/reference/cart)

Deployment and protected-data guidance checked against Shopify documentation on December 4, 2026. Recheck the requirements at submission time.

## Maintenance and ownership

Maintain this README alongside the source code. Record changes in a changelog, keep API versions and dependencies supported, and test every release against the acceptance checklist. Do not commit `.env`, credentials, production database files or customer exports. No open-source license or public redistribution permission is asserted by this README; the developer must choose the appropriate licensing terms before distribution.

**Support:** Techievolve (add the verified support email and website before public launch).
