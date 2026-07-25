---
name: RK Engineering ERP
description: Instrument-panel product UI for a Pakistani agri-machinery manufacturer, inherited from rkengineering.pk's forest-green/harvest-gold identity, dialed to a calmer register for all-day data entry.
colors:
  primary-rk-forest: "#1a5c3a"
  accent-harvest-gold: "#eda01d"
  background-field-paper: "#f7f8f7"
  card: "#fdfdfc"
  foreground-furrow-ink: "#221f1c"
  secondary-muted: "#f1efe9"
  muted-foreground: "#6b6459"
  border: "#e4e0d9"
  destructive: "#b3261e"
  income: "#1a5c3a"
  expense: "#b8572e"
  chart-cool-steel: "#3d6f8f"
  chart-clay: "#4a3520"
typography:
  display:
    fontFamily: "Bebas Neue, Arial Narrow, sans-serif"
    fontSize: "clamp(1.5rem, 3vw, 3.75rem)"
    fontWeight: 400
    lineHeight: 1.0
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Outfit, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  label:
    fontFamily: "Outfit, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.01em"
rounded:
  sm: "5px"
  md: "6px"
  lg: "8px"
  xl: "11px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.primary-rk-forest}"
    textColor: "{colors.background-field-paper}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "#134a2e"
  button-secondary:
    backgroundColor: "{colors.secondary-muted}"
    textColor: "{colors.foreground-furrow-ink}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  button-destructive:
    backgroundColor: "{colors.destructive}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  badge-approved:
    backgroundColor: "{colors.primary-rk-forest}"
    textColor: "#ffffff"
    rounded: "{rounded.xl}"
    padding: "2px 10px"
---

# Design System: RK Engineering ERP

## 1. Overview

**Creative North Star: "The Instrument Panel"**

RK Engineering builds the machines Pakistani farmers trust with their harvest; this ERP is the panel their own staff trust with the business. It inherits its identity directly from rkengineering.pk — forest green, harvest gold, the condensed industrial voice of Bebas Neue — but this is the product register, not the marketing register: design serves the workflow, it doesn't perform for a visitor. Where the parent site can shout ("MANUFACTURING EXCELLENCE" in a hero), this system speaks at the volume of a foreman reading a gauge: steady, legible, unhurried, correct.

The body surface deliberately breaks from the parent site's warm sand/cream hero background. Cream-on-white is the default "AI product" tell of this era, and more importantly, a data-dense screen used eight hours a day needs a cooler, quieter neutral than a marketing hero does. Warmth is preserved — it lives in the forest-green primary, the harvest-gold accent, and the Bebas Neue display type — while the working surface itself stays a true near-white with only a whisper of green tint, so the accent colors (and the money) are what carry visual weight, not the background.

This system explicitly rejects two failure modes named in PRODUCT.md: the **generic SaaS default** (purple/indigo gradients, pill-everything, no connection to RK's actual identity) and **playful consumer styling** (bouncy illustration, cartoonish color, delight-for-its-own-sake on a screen that handles payroll and other people's money).

**Key Characteristics:**
- Forest green does the work; harvest gold is reserved for meaning (approvals, subsidy badges, highlights) — never decoration.
- Bebas Neue is a numbers-and-headers instrument, not a paragraph font — restraint keeps the industrial voice from tipping into shouting.
- Flat by default; elevation is earned by interaction state, not applied for polish.
- Every financial number gets a semantic color (income green, expense rust) so a scanned screen reads correct/incorrect at a glance, even before the labels are read.

## 2. Colors

Two brand colors carry identity (forest green, harvest gold); everything else is a disciplined near-neutral scale that gets out of the way of the data.

### Primary
- **RK Forest** (#1a5c3a / oklch(42.4% 0.087 156.6)): the brand's own green, unchanged from rkengineering.pk. Primary actions, active nav state, the one color allowed to fill a large surface (sidebar).

### Secondary
- **Harvest Gold** (#eda01d / oklch(76.3% 0.156 73.1)): rkengineering.pk's wheat/gold accent, inherited at matched saturation. Reserved for meaning — "Government Approved" badges, subsidy-scheme tags (PCAP/AFMP), the one highlighted stat on a card. Never a background fill larger than a badge or button.

### Neutral
- **Field Paper** (#f7f8f7): the working background. True near-white, chroma pushed a hair toward the brand's own green hue (not warm sand) rather than tinted "for elegance" — see the Restrained Warmth Rule below.
- **Card** (#fdfdfc): surfaces sit one step lighter than the page so structure reads without a border on every edge.
- **Furrow Ink** (#221f1c): body text and headings. A soft near-black matched to rkengineering.pk's own text color, never pure #000.
- **Muted** (#f1efe9): secondary buttons, subtle section backgrounds, disabled fills.
- **Border** (#e4e0d9): the one hairline value used everywhere a division is needed.
- **Muted foreground** (#6b6459): secondary text — captions, timestamps, helper text. Never used for anything the user must act on; verified ≥4.5:1 against Field Paper.

### Semantic (ledger + status)
- **Income** (#1a5c3a): same as primary — money coming in is on-brand green.
- **Expense** (#b8572e): warm rust/terracotta, not alarm-red. Expenses aren't errors; this hue reads "spent" without triggering the same alarm as Destructive.
- **Destructive** (#b3261e): reserved for void/delete/blocking-error states only. Deliberately a different hue family from Expense so a staff member never confuses "this month's spend" with "something is wrong."

### Named Rules
**The Restrained Warmth Rule.** Warmth belongs to the accent and the type, not the background. The page surface stays a true near-neutral; forest green and harvest gold are what make the screen feel like RK Engineering, not a tinted background.

**The Gold Is Meaning Rule.** Harvest Gold never fills more than a badge, icon, or button. The moment it becomes a section background or a large panel, it has stopped meaning "approved/highlighted" and started meaning "decoration" — rewrite it back down.

## 3. Typography

**Display Font:** Bebas Neue (with Arial Narrow, sans-serif fallback)
**Body Font:** Outfit (with system-ui, sans-serif fallback)
**Label Font:** Outfit, medium weight, slight positive tracking

**Character:** A condensed industrial display paired with a geometric, highly legible body — the same contrast-axis pairing rkengineering.pk uses, kept because it works: Bebas Neue supplies the brand's voice in short bursts (page titles, KPI numbers, section headers), Outfit carries every sentence, label, and table cell a user actually has to read closely.

### Hierarchy
- **Display** (400, `clamp(1.5rem, 3vw, 3.75rem)`, line-height 1.0): page titles and hero KPI numbers only. Capped at 3.75rem (60px) even on wide screens — this is a dashboard, not a landing page; the ceiling stays well under the 6rem brand-marketing max.
- **Headline** (600, 1.5rem, line-height 1.2): card and section titles.
- **Title** (500, 1.125rem, line-height 1.3): table headers, dialog titles.
- **Body** (400, 0.9375rem, line-height 1.5): all form fields, table cells, descriptions. Capped at 75ch measure in long-form contexts (audit diffs, notes).
- **Label** (500, 0.8125rem, letter-spacing 0.01em): form labels, badges, chips.

### Named Rules
**The Numbers-Only Rule.** Bebas Neue is for numerals and short titles (≤ 4 words). The instant it wraps to a second line of prose, switch to Outfit — Bebas Neue was never drawn for paragraphs and reads poorly past a headline.

## 4. Elevation

Flat by default, tonal layering over shadows. Cards are separated from the page by a one-step-lighter fill (`card` vs `background`) and a 1px `border`, not a shadow — this keeps the resting UI calm and lets a real shadow mean something when it does appear (an open dropdown, a modal, a dragged row).

### Shadow Vocabulary
- **Overlay** (`box-shadow: 0 8px 24px -4px oklch(24% 0.007 67.5 / 18%)`): dialogs, popovers, dropdown menus — anything floating above the page on interaction.
- **Drag/lift** (`box-shadow: 0 4px 12px -2px oklch(24% 0.007 67.5 / 14%)`): a row or card actively being dragged or reordered.

### Named Rules
**The Flat-By-Default Rule.** Surfaces at rest never carry a shadow. Shadow is exclusively a response to being above the page's normal stacking order (open, dragged, floating) — never applied to a static card "for depth."

## 5. Components

Steady and legible: components look like instruments, not ornaments. Borders over shadows, solid fills over gradients, state changes over decoration.

### Buttons
- **Shape:** rounded corners (6px) — enough to soften without reading as playful.
- **Primary:** RK Forest fill, Field Paper text, 10px/16px padding. Used once per view for the one primary action (Save, Finalize, Mark Attendance).
- **Secondary:** Muted fill, Furrow Ink text — the default for every non-primary action.
- **Destructive:** Destructive-red fill, white text — void/delete/cancel actions only, always paired with a confirmation summary per PRODUCT.md's "nothing silently disappears" principle.
- **Hover/Focus:** primary darkens one step (#134a2e); all buttons get a 2px ring in their own color at 45–50% opacity on keyboard focus.

### Chips / Badges
- **Approved / status badges:** solid RK Forest or Harvest Gold fill depending on meaning (system-verified vs highlighted/promotional), fully-rounded (11px), 2px/10px padding, small caps label type.
- **Category chips (ledger):** outline style at rest, filled on selection — built for the "most-used categories first" chip row in the ledger entry form.

### Cards / Containers
- **Corner Style:** 8px radius.
- **Background:** Card (#fdfdfc) on Field Paper (#f7f8f7).
- **Shadow Strategy:** none at rest (see Elevation); border only.
- **Border:** 1px solid Border (#e4e0d9).
- **Internal Padding:** 24px (lg spacing step); 16px on mobile card variants used in the attendance grid.

### Inputs / Fields
- **Style:** 1px Border stroke, Card background, 6px radius.
- **Focus:** border shifts to RK Forest, 2px forest-green ring at 45% opacity — no glow, no color-shifted background.
- **Error / Disabled:** error state uses Destructive-red border + helper text in the same red, never just a red border with no text (per the "no dumb affordances" reading of PRODUCT.md's transparency principle — the reason for the error is always stated). Disabled: Muted background, Muted-foreground text, no border color change.

### Navigation
- Left sidebar on desktop (RK Forest dark fill, Field-Paper text, Harvest-Gold active-state indicator), collapsing to a bottom tab bar or slide-out sheet on mobile for one-handed factory-floor use. Active item: Harvest Gold text/icon on the dark sidebar fill — the one place gold is allowed a slightly larger footprint, because it's a single-line indicator, not a panel.

### The QR Product Page (signature component)
The public `/p/[id]` page is the one surface allowed to lean closer to the parent site's fuller marketing energy (per PRODUCT.md) — larger imagery, the Field Paper background may shift toward the parent site's warmer tone for this page only, Bebas Neue may run larger. It is the one moment this system performs for an outside visitor (a customer or dealer scanning a sticker) rather than serving an internal workflow.

## 6. Do's and Don'ts

### Do:
- **Do** keep Harvest Gold under ~10% of any screen's surface area — badges, one highlighted stat, active-nav indicator. Its rarity is what makes "approved" and "highlighted" mean something.
- **Do** use Income-green and Expense-rust consistently everywhere money appears (ledger, payroll, reports) so the color alone communicates direction before the number is read.
- **Do** show the math: payroll and ledger totals get plain-language breakdowns near the number (per PRODUCT.md's "show the math" principle), not just a bold total.
- **Do** confirm destructive/financial actions with a plain-language summary of consequences before the action fires.

### Don't:
- **Don't** use purple/indigo gradients, rounded-pill buttons everywhere, or any other generic-SaaS-default chrome that has no connection to RK's actual identity (PRODUCT.md anti-reference).
- **Don't** reach for bouncy illustration, cartoonish color, or Duolingo/Notion-style playful motion — this product handles payroll and money and should read as serious and dependable (PRODUCT.md anti-reference).
- **Don't** apply a shadow to a resting card "for depth." Depth comes from the Card/Background tonal step and the border, never a static shadow.
- **Don't** let Bebas Neue run more than 4 words or wrap to a second line — switch to Outfit past that point.
- **Don't** tint the working background toward warm sand/cream. That's the parent marketing site's job, not this product's — see the Restrained Warmth Rule.
