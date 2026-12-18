# Jerry's Beverage Manager v0.2 — staging prototype
Separate Next.js / Supabase project. Do not replace the cigar tracker repository.

## Setup
1. Create a new Supabase project. Run `schema.sql` in its SQL editor. Tables use RLS with no public policies; server routes use the service role.
2. In Authentication, disable public signups and create/confirm your manager user. Set MANAGER_EMAIL to that exact email.
3. Create a separate private GitHub repository and upload the contents of this folder (including hidden configuration files, excluding secrets). Import that repo into Vercel as a Next.js project.
4. Add the variables from `.env.example` in Vercel settings. Use the new Supabase URL, anon key and service role key. Set Clover merchant ID and read-only API token for US production. Never put secrets in GitHub or browser code. CRON_SECRET is reserved for a future scheduler.
5. Deploy. For local development use `.env.local`, `npm install`, `npm run dev`. Run `npm test` for finance tests and `npm run build` before deployment.
6. Sign in. In Settings, sync a single day first. Compare candidate sales with Clover before adding more dates. The importer only stages paid orders and currently categorized Beer/Wine items. Upserts use line IDs. Imports may partially succeed; retry the same period.
7. Add inventory products, opening inventory dated before first sale, and purchases. Wine quantities are total milliliters (six 750 mL bottles = 4500); cost is total acquisition cost, not unit cost. Map each Clover item to its consumption quantity. Enter direct expenses separately; do not enter inventory purchases again as expenses.

## Limitations / safety
Not production accounting software yet. No live API or database tests, no dependency install/build validation. Clover line price and quantity assumptions must be verified. Discounts, refunds, voids, deleted items, historic category changes, partial payments, modifiers, taxes and stale previously imported rows are not fully reconciled. The importer flags some anomalies but may miss others. All revenue/profit is provisional even if no flags. No review resolution UI yet. Inventory replay skips uncostable movements; stock and historical reports may therefore be inaccurate. Mappings apply retrospectively; historical edits recalculate costs. No automatic sync, invoice OCR, CSV importer, expense editing, audit trail, physical count reconciliation or payment timing/cash flow yet. Date inputs use browser timezone. JSON export is not an automated backup or restore. Use a separate database and do not rely on reports until reconciled. Vercel commercial hosting may require a paid plan. Manual sync may time out on busy days; use short ranges.
