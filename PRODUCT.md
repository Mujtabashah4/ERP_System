# Product

## Register

product

## Users

Non-technical factory and office staff at RK Engineering (Pakistani agri-machinery manufacturer: Super Seeders, Rotavators, Potato Graders, Disc Harrows, Chisel Ploughs, Cold Storage). Three roles:

- **Moderator** — data entry: attendance, ledger, bookings, customers. Uses cheap Android phones, often one-handed at the factory gate or on the shop floor.
- **Admin** — moderator scope + payroll/loans read-write, reports.
- **Super Admin** — full control: finalizes payroll, manages users/settings/audit.

Context of use: mixed desktop (office) and mobile (factory floor, gate, warehouse) on inconsistent connectivity. Minimal typing tolerance, big touch targets, Urdu labels needed for some staff.

## Product Purpose

A one-login, one-dashboard business management system replacing scattered paper registers and ad-hoc spreadsheets: attendance → payroll → payslips, a daily expense/income ledger, a QR-coded product catalogue, and a customer/booking pipeline (including government subsidy-scheme bookings — PCAP/AFMP). Success = staff trust the numbers because every record shows who entered it and when, nothing silently disappears, and daily tasks (mark attendance, log an expense, create a booking) take seconds, not minutes.

## Brand Personality

Trustworthy, modern, calm. Inherits credibility from the parent brand (rkengineering.pk: forest green + wheat-gold, government-approved supplier, condensed industrial display type) but dials down the industrial intensity for a tool used all day for data entry and money — quieter, steadier, less "shouting hero section," more "instrument panel you can trust." Confidence through clarity and restraint, not decoration.

Exception: the public `/p/[id]` QR product page is the one branded showcase moment (a customer/dealer scans a sticker on a machine) and may lean closer to the parent site's fuller industrial energy since it represents RK Engineering to an outside audience.

## Anti-references

- **Generic SaaS dashboard default**: purple/indigo gradients, rounded-pill everything, generic "AI startup" chrome with no connection to RK's actual identity. If it could be reskinned for any B2B SaaS product with a find-and-replace, it's wrong.
- **Playful/consumer app styling**: bright cartoonish UI, bouncy Duolingo/Notion-style illustration and motion. This handles payroll, loans, and money — it should read as serious and dependable, not delightful-for-its-own-sake.

## Design Principles

1. **Show the math, that's transparency** — payroll, ledger totals, and audit diffs are never black boxes; the UI surfaces the calculation, not just the result.
2. **One thing, then everything else** — the settlement cascade, the single-go booking flow, the 10-second ledger entry: one deliberate user action, the system handles every downstream consequence in one transaction.
3. **Fast on a cheap phone, not just a fast laptop** — every core workflow (attendance, ledger entry, QR scan) is designed mobile-first, one-handed, low-typing, for the actual hardware staff carry.
4. **Nothing silently disappears** — soft deletes, void-with-reason, visible history everywhere; the UI never hides a financial record, only marks it voided/inactive with who and why.
5. **Quiet authority over decoration** — restraint carries the trust; the RK brand shows up in disciplined color and type choices, not ornamental flourish.

## Accessibility & Inclusion

- WCAG AA contrast minimum on the whole app (§7.5 of RK_ERP_MASTER_SPEC.md), touch targets ≥44px, full keyboard reachability.
- Bilingual: English + Urdu (`next-intl`, `ur.json` catalog), Urdu rendered `dir="rtl"` with a Noto Nastaliq Urdu font subset — RTL is a first-class layout mode, not a mirrored afterthought.
- Reduced-motion alternative for every animation.
- Optimistic UI reserved for safe, reversible actions only (attendance toggles); destructive/financial actions always confirm with a plain-language summary of consequences.
