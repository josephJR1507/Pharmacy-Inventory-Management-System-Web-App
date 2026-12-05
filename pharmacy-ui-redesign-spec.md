# Pharmacy Management System — UI Redesign Spec

**Scope:** Full rewrite of the UI layer. Soft, iOS/macOS-inspired aesthetic for desktop (Windows + Mac browsers). Healthcare-appropriate: calm, trustworthy, low visual noise.

**Stack this targets:**
- Next.js 16.2.9 (App Router assumed) + TypeScript 5
- React 19.2.4
- Tailwind CSS v4
- shadcn/ui on @base-ui/react
- Lucide React (icons)
- Zustand (state)
- Recharts (charts)
- Zod (forms/validation)
- NextAuth.js 5 beta
- react-hot-toast
- clsx, tailwind-merge, class-variance-authority, tw-animate-css

---

## 1. Design Tokens

Tailwind v4 uses CSS-first config via `@theme` in your global CSS file (no `tailwind.config.js` color extension needed). Add this block to `app/globals.css` (or wherever `@import "tailwindcss"` lives):

```css
@theme {
  /* Brand */
  --color-brand-primary: #9BC8E6;     /* Primary Blue */
  --color-brand-secondary: #B9E6D4;   /* Secondary Mint */
  --color-brand-teal: #3E7A74;        /* Deep Teal */

  /* Surfaces */
  --color-surface-bg: #F8F4EF;        /* Page background */
  --color-surface-card: #FFFFFF;      /* Card background (or use bg with opacity) */
  --color-surface-border: #D9D3CC;    /* Borders / dividers */

  /* Radii */
  --radius-card: 20px;
  --radius-button: 16px;
  --radius-input: 14px;
  --radius-sidebar: 28px;

  /* Shadows */
  --shadow-card: 0 4px 20px rgba(0, 0, 0, 0.04);
  --shadow-card-hover: 0 8px 28px rgba(0, 0, 0, 0.07);

  /* Fonts */
  --font-sans: "Inter", "SF Pro Display", "Geist", system-ui, sans-serif;
}
```

This makes `bg-brand-primary`, `text-brand-teal`, `border-surface-border`, `rounded-card`, `shadow-card`, etc. available as native Tailwind utilities — no arbitrary values needed.

**Do not deviate from this palette.** No additional brand colors. Status colors (success/warning/error) are derived below, not separately invented.

### Status colors (for toasts, badges, alerts)
| State | Background | Text |
|---|---|---|
| Success | `--color-brand-secondary` (#B9E6D4) | `--color-brand-teal` |
| Warning | `#F3EAD3` (light beige — new, scoped to warning only) | `#8A6D1F` |
| Error | `#F4D9D6` (soft desaturated red — new, scoped to error only) | `#A14B43` |

---

## 2. Layout Shell

### Sidebar
- Fixed left, full viewport height
- `background: var(--color-brand-teal)`
- `border-radius: 0 var(--radius-sidebar) var(--radius-sidebar) 0`
- Width: `~260px` expanded, optionally collapsible to icon-only `~80px`
- Nav items: icon (Lucide, 20px) + label, `gap-3`, `rounded-2xl` hover/active background using `rgba(255,255,255,0.12)` for active, `rgba(255,255,255,0.06)` for hover
- Active item text: white, `font-medium`
- Inactive item text: `rgba(255,255,255,0.75)`
- Sections in order: Dashboard, Sales, Inventory, Customers, Suppliers, Purchases, Reports, Branches, Users, Settings

### Top Bar
- `bg-surface-bg`, no shadow or hairline `border-b border-surface-border`
- Left: nothing or breadcrumb
- Center/Left: search input (rounded-input, 44px height)
- Right: branch selector dropdown → notifications bell icon (Lucide `Bell`) → user avatar (shadcn `Avatar`)
- Height: ~64–72px

### Page container
- `bg-surface-bg` for the whole viewport behind the sidebar
- Content area: `p-6` or `p-8`, max content width optional, generous `gap-6` between cards/sections

---

## 3. Component Mapping (shadcn/ui primitives → token overrides)

Since this is shadcn/ui on @base-ui/react, **override the existing component styles via the `cva` variant definitions and `className` defaults in `components/ui/*.tsx`**, rather than hand-rolling new components. Specifics:

### `components/ui/card.tsx`
```
rounded-card bg-surface-card shadow-card p-6
```
Hover (only on interactive/clickable cards): `hover:shadow-card-hover transition-shadow duration-250`

### `components/ui/button.tsx`
- **Primary variant:** `bg-brand-primary rounded-button h-12 text-white font-medium hover:brightness-95 hover:-translate-y-0.5 transition-all duration-200`
- **Secondary variant:** `bg-brand-secondary rounded-button h-12 text-brand-teal font-medium`
- **Outline variant:** `bg-transparent border border-brand-teal text-brand-teal rounded-button h-12`
- Avoid default shadcn harsh focus rings — use a soft `focus-visible:ring-2 focus-visible:ring-brand-primary/40`

### `components/ui/input.tsx`
```
rounded-input border border-surface-border h-11 px-4
focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary
```

### `components/ui/table.tsx`
- Wrap in a card-style container: `rounded-card overflow-hidden border border-surface-border`
- Header row: sticky, `bg-surface-bg`, `text-brand-teal font-semibold`
- Rows: `border-b border-surface-border/60 hover:bg-brand-primary/5 transition-colors`
- No vertical borders between cells — horizontal separators only
- Row height generous: `h-14` minimum

### `components/ui/badge.tsx`
- Map `variant="success"` → mint bg / teal text
- Map `variant="warning"` → beige bg / amber text
- Map `variant="destructive"` → soft red bg / muted red text
- `rounded-full px-3 py-1 text-xs font-medium` (pill shape, not rounded-rectangle)

### `components/ui/dialog.tsx` (modals)
- `rounded-card` on `DialogContent`
- `shadow-card-hover` instead of default shadcn shadow
- Overlay: `bg-black/20 backdrop-blur-sm` (soft, not harsh black)

### Toasts (react-hot-toast)
Configure the `Toaster` component's `toastOptions` to match:
```ts
toastOptions={{
  success: { style: { background: '#B9E6D4', color: '#3E7A74', borderRadius: '20px' } },
  error: { style: { background: '#F4D9D6', color: '#A14B43', borderRadius: '20px' } },
  style: { boxShadow: '0 4px 20px rgba(0,0,0,0.04)', padding: '16px' },
}}
```

### Charts (Recharts)
- Line/area chart strokes: `--color-brand-primary`
- Use smooth curves: `type="monotone"` on `<Line>` / `<Area>`
- Grid lines: very light, `stroke="#D9D3CC"` at low opacity (e.g. `strokeOpacity={0.4}`)
- No harsh axis borders

---

## 4. Typography

Set in `app/layout.tsx` via `next/font`:
```ts
import { Inter } from "next/font/google";
const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
```
Apply `font-sans` (now mapped to Inter) as the base body font. Headings: `font-semibold` to `font-bold` (600–700), body: `font-normal` to `font-medium` (400–500). Generous `leading-relaxed` for body text, tight `tracking-tight` for large headings.

---

## 5. Dashboard Page Structure

`app/(dashboard)/page.tsx` (adjust to your actual route group):

1. **Stat card row** (`grid grid-cols-1 md:grid-cols-4 gap-6`): Total Sales, Total Orders, Low Stock Items, Expiring Products — each a `Card` with large number, label, and a small trend indicator (up/down % using `brand-secondary`/error tones)
2. **Sales Overview** — full-width or 2/3-width card, Recharts `LineChart` with smooth curve
3. **Top Selling Products** — card with ranked list, 1/3-width, sits beside the chart
4. **Branch Performance** — comparison view (bar chart or ranked card list)
5. **Recent Transactions** — table component per spec in Section 3

---

## 6. Animation Rules

- All transitions: `duration-200` to `duration-300`, `ease-out`
- Card hover: shadow elevation only, no scale unless explicitly a clickable card (then `hover:-translate-y-0.5`)
- Page transitions: simple fade-in (`tw-animate-css`'s `animate-in fade-in duration-300` on route content, or Next.js view transitions if already set up)
- No bounce, no spring, no excessive motion

---

## 7. Explicit Non-Goals / Constraints

- Do not introduce colors outside the palette in Section 1, except the two new scoped status tones (warning beige, error red) defined in Section 1.
- Do not use sharp corners anywhere (`rounded-none` is banned in this redesign).
- Do not use saturated/bright colors for emphasis — rely on the teal/primary-blue hierarchy instead.
- Tables must not look like spreadsheets — no full grid borders.
- Keep this restricted to the **UI/presentation layer**: component styling, layout, tokens. Do not change data-fetching logic, Zustand store shape, Zod schemas, or auth flow as part of this pass.

---

## 8. Suggested Implementation Order

1. Add `@theme` token block to global CSS (Section 1)
2. Update `next/font` Inter setup in root layout (Section 4)
3. Restyle shared primitives in `components/ui/` (Section 3) — this cascades to most of the app automatically since shadcn components are reused everywhere
4. Rebuild sidebar + top bar shell (Section 2)
5. Rebuild dashboard page using updated primitives (Section 5)
6. Sweep remaining pages (Sales, Inventory, Customers, etc.) to confirm they inherit correctly from the updated primitives; patch any one-off custom styles that bypass `components/ui/`
