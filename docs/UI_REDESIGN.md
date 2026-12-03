# UI/UX Redesign: FarmChain Trace

Frontend-only redesign. No backend code, database schema, API contract, role or permission was changed.

## Design system

| Token | Value | Where |
|---|---|---|
| Primary (Deep Forest Green) | `#145C3D` | `brand-700`: primary buttons, sidebar, headings accents |
| Secondary (Natural Green) | `#218B55` | `brand-500`: charts, focus rings, highlights |
| Accent (Fresh Leaf Green) | `#86C95A` / `#6CB33F` | `leaf-400/500`: eyebrows on photos, status dots |
| Background | `#F8FAF8` | `slate-50` (neutral scale re-tuned to green-grey) |
| Surface | `#FFFFFF` | cards, tables, dialogs |
| Text | `#17231D` | `slate-900` |
| Muted text | `#68756D` | `slate-500` |

Typography: Plus Jakarta Sans (headings), Inter (body), JetBrains Mono (codes and hashes).
Tokens live in `client/tailwind.config.js`; component classes (`btn-*`, `card`, `input`, `skeleton`,
`eyebrow`, `photo-fallback`) in `client/src/index.css`. 44 px minimum touch targets; reduced-motion respected.

## Shared components added (`client/src/components/ui/index.jsx`)

- `Photo`: local photograph with object position, lazy loading, alt text, readability overlays and a
  designed fallback when the file is missing.
- `PublicHero`: photo banner for public pages.
- `DonutChart`, `BarList`: dependency-free SVG/CSS charts fed only by API values.
- `StatSkeleton` and skeleton `LoadingBlock`: loading states.
- Restyled `Logo`, `StatCard`, `PageHeader` (eyebrow support) and `EmptyState`.
- `components/trace/JourneyStepper.jsx`: Farmer → Harvest → Distributor → Retailer → Consumer stepper derived
  from the batch status and recorded custody events only.

## Pages

- Homepage: hero, live statistics (`/api/public/stats`), how it works, journey visualisation, features,
  hash-chain explanation, QR verification with code entry, partner benefits, about, call to action, footer.
- About, How it works and Verify (scan) have photo headers. The trace page has a photo header and the journey stepper.
- Login and registration: split layout with photograph; form behaviour unchanged.
- Dashboard shell: solid forest-green sidebar, page title in the top bar, account menu, mobile drawer with Escape to close.
- Dashboards: role photo banner with greeting and primary action.
  - Farmer: batch pipeline donut and harvest summary.
  - Distributor: custody activity bars and quick actions.
  - Retailer: stock availability donut and quick actions.
  - Admin: users by role, batches by stage, transfers by status and record integrity.
- Every other app page inherits the new design system.

## Photography

Eight documentary photographs taken in Bangladesh, from Wikimedia Commons under CC BY 2.0/3.0/4.0 and
CC BY-SA 3.0/4.0. They show rice transplanting, a paddy harvest in a Sunamganj haor, paddy threshing,
floating vegetable gardens, a vegetable stall, a floating market, Kawran Bazar (Dhaka) and a rural paddy
landscape. Each is stored locally in `client/public/assets/images/` at 1600, 960 and 640 px (progressive JPEG,
metadata stripped) and served with `srcset`/`sizes`, so phones and cards load the smaller files.
Alt text, focal points and credits live in `client/src/content/images.js`. Attribution is shown on the public
`/credits` page (linked from the footer) and in `client/public/assets/images/CREDITS.md`.

## Not included / remaining

- Forgot-password: the backend has no password-reset endpoint, so no page was added.
- Charts use only aggregates the dashboard API already returns; there are no time-series charts because the
  API has no time-series endpoint.

## Verification

- `npm run build` (client) succeeds.
- `npm test` (server): 63/63 pass.
- `scripts/e2e.js`: full farmer → distributor → retailer → consumer → admin walkthrough passes with no browser
  console errors. One wait string was updated to the new homepage wording ("Batches recorded").
- Playwright sweep of 32 routes at 1440 px and 390 px: no runtime errors, no horizontal overflow.
- Image check at 1440 px and 390 px on all photo pages: every visible image loads (HTTP 200, decoded) and has alt text;
  no photo slot falls back. All 24 image files return 200 and are copied into `dist/assets/images/` by the build.
