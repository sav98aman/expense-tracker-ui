# Finley — Design System & UI Specification (`DESIGN.md`)

Finley is a modern, light-first **Personal Finance OS** for expense tracking, category budgeting, SIP/recurring bill reminders, and cashflow analytics across Mobile (Android/iOS) and Responsive Web.

---

## 1. Visual Direction & Mood
- **Theme Mode:** Strict **Light Mode Only** (clean, crisp, high-trust fintech aesthetic; avoid dark mode or heavy neon gradients).
- **Aesthetic Inspiration:** Crisp commercial SaaS fintech (clean off-white canvas, pure white elevated cards, razor-thin subtle borders, tabular numeric alignment, emerald-green financial trust cues).
- **Brand Personality:** Calm, transparent, intelligent, uncluttered, mobile-first with desktop bento scaling.

---

## 2. Color Palette (`LIGHT_THEME`)

### Core Surfaces & Borders
| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `bg` | `#F5F7F6` | Main application canvas background (cool mint-tinted off-white) |
| `surface` / `sidebarBg` | `#FFFFFF` | Cards, modals, navigation bars, desktop left sidebar |
| `surfaceAlt` | `#EEF2F0` | Inset metric boxes, subtle input fills, chart tracks, inactive segmented tabs |
| `surfaceHover` | `#F8FAF9` | Web hover states on rows and navigation items |
| `border` | `#E2E8E5` | Default 1px hairline border for cards, pills, and dividers |
| `borderStrong` | `#CBD5D1` | Focus states, switches, emphasized borders |
| `overlay` | `rgba(12, 22, 18, 0.55)` | Modal backdrop overlay |

### Typography Colors
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `text` | `#0C1612` | Primary headings, currency totals, active labels |
| `textMuted` | `#475569` | Secondary descriptions, subtitles, form labels |
| `textSubtle` | `#64748B` | Micro-kickers, axis labels, placeholder text |

### Brand & Semantic Accents
| Token | Main Hex | Soft Tint Hex | Usage |
| :--- | :--- | :--- | :--- |
| `primary` / `emerald` | `#059669` | `#ECFDF5` | Primary CTA buttons, brand mark, healthy budgets, active tabs, positive savings |
| `primaryDark` | `#047857` | — | Pressed primary states |
| `rose` | `#E11D48` | `#FFF1F2` | Expense totals, over-budget alerts, destructive actions (Sign Out / Delete) |
| `amber` | `#D97706` | `#FFFBEB` | Warning threshold alerts (`NEAR_LIMIT`), moderate spend, "Wants" allocation |
| `indigo` | `#4F46E5` | `#EEF2FF` | Investment / SIP metrics, Needs allocation, Pro membership accents |
| `sky` | `#0284C7` | `#E0F2FE` | Daily spend trend lines and informational banners |

### Chart Palette
Ordered categorical colors for Donut/Category breakdowns:
`#059669`, `#3B82F6`, `#F59E0B`, `#8B5CF6`, `#E11D48`, `#06B6D4`, `#EC4899`, `#14B8A6`

---

## 3. Brand Logo & Splash Motion
- **Logo Mark (`FinleyLogo`):** Rounded squircle (`rx=26` on `100×100` viewBox) with subtle emerald gradient (`#10B981` → `#059669` → `#0F766E`), crisp white geometric `"F"` monogram (`strokeWidth=9.5`, rounded caps), and a rising `#A7F3D0` wealth growth arc ending in a bright circular node.
- **Splash Animation:** Logo blooms cleanly from center scale `0.04 → 1.0` with an expanding aura ripple (`#059669`), accompanied by curved incoming/outgoing rupee/dot motion paths converging toward the center (no static loading bar).

---

## 4. Typography & Numeric Formatting
- **Font Style:** System clean geometric sans (`SF Pro` / `Roboto` / `Inter` equivalent).
- **Numeric Discipline:** **Always** apply `font-variant-numeric: tabular-nums` (`fontVariant: ['tabular-nums']`) on all currency amounts, percentages, axis ticks, and scores.
- **Type Scale (`TYPO`):**
  - **Hero Amount:** `32px`, `900` weight, `-0.7` letter-spacing, tabular-nums
  - **Page Title (`H1`):** `22–24px`, `800` weight, `-0.4` letter-spacing
  - **Section / Header (`H2`):** `18px`, `800` weight, `-0.2` letter-spacing
  - **Card Title:** `15px`, `800` weight, `-0.1` letter-spacing
  - **Body:** `14px`, `500` weight, `20px` line-height
  - **Caption / Meta:** `12px`, `600` weight, `17px` line-height
  - **Kicker / Micro Label:** `10px`, `800` weight, `0.9` letter-spacing, uppercase

---

## 5. Layout, Spacing, Radii & Elevation

### Spacing Scale (`SPACING`) & Responsive Grid
- `xs: 4px`, `sm: 8px`, `md: 12px`, `lg: 16px`, `xl: 20px`, `xxl: 28px`
- **Breakpoints:**
  - **Mobile (`< 720px`):** `14px` horizontal padding, `12px` grid gap, bottom tab bar with centered floating circular `+` Add button (`54×54`, `#059669`), single-column vertical flow.
  - **Tablet (`720px – 1023px`):** `20px` padding, `80px` compact icon sidebar.
  - **Desktop (`>= 1024px`):** `28px` padding, `16px` grid gap, `252px` left sidebar + top toolbar (month switcher, sync button, stealth privacy eye toggle) + 2-column Bento grid.

### Border Radii (`RADII`)
- `sm: 8px` (mini steppers, icon chips)
- `md: 12px` (inset tiles, input fields, action rows, small buttons)
- `lg: 16px` (standard cards)
- `xl: 20px` (hero cards, desktop modal containers)
- `pill: 999px` (badges, category chips, filter tabs)

### Shadows
- **Card Elevation:** `0 1px 3px rgba(12,22,18,0.05), 0 8px 24px -10px rgba(12,22,18,0.08)`
- **Floating / Modal Elevation:** `0 10px 30px -8px rgba(12,22,18,0.14)`

---

## 6. Core Component Standards

1. **Cards (`Card`):** `#FFFFFF` background, `1px solid #E2E8E5`, `16px` radius, `18px` padding, subtle card shadow.
2. **Inset Metric Boxes:** `#EEF2F0` background, `1px solid #E2E8E5`, `12px` radius — used inside cards for 2×2 financial metrics (`Actual`, `Budget`, `Remaining`, `Daily Pace` or `Monthly Income`, `Total Expenses`, `Invested`, `EOM Forecast`).
3. **Buttons (`AppButton`):**
   - `primary` (`#059669` fill, `#FFFFFF` text)
   - `secondary` (`#FFFFFF` fill, `1px solid #E2E8E5`, `#0C1612` text)
   - `soft` (`#ECFDF5` fill, `#059669` text)
   - `dangerSoft` (`#FFF1F2` fill, `#E11D48` text)
4. **Badges & Filter Tabs:** Pill shape (`borderRadius: 999`), soft tinted background + `28%` opacity tinted border + bold uppercase text (`10–11px`).
5. **Accordion / Collapsible Settings Cards:** Icon container (`36×36`, `11px` radius) + Title + 1-line summary + Status `<Badge>` + chevron (`chevron-down` / `chevron-up`), collapsed by default to keep Settings clean.
6. **Sub-Pages / Modals:** Always include a clear **`← Back`** button (`36×36` rounded square button) on the top-left of the header (`Categories & Channels`, `Recurring Bills & SIPs`, `Membership & Plans`).

---

## 7. Data Visualization Rules
- **No static/cluttered text bars above graphs:** Tooltips appear **directly inside the chart area on hover (web) or tap (mobile)** as elevated white floating cards (`#FFFFFF`, subtle shadow, colored dots + tabular numbers).
- **Safe-to-Spend Gauge (`SemiGauge`):** 180° rounded-cap arc showing daily allowance (`#059669`) or financial health score (`0–100`).
- **Spend Pace vs Budget (`AreaTrendChart`):** Smooth cumulative actual spend curve (green when `<= pace`, red `#E11D48` when `> pace`), daily spend curve (`#0284C7`), dashed linear budget target (`#4F46E5`), with mode pills (`All 3 Lines`, `Total vs Pace`, `Daily Trend`).
- **Month-Wise Trend (6 Months) (`MonthComparisonChart`):** 6 consecutive month columns (`Jul–Dec`), grouped rounded bars (`#E11D48` Spend vs `#059669` Invested), dashed Y-axis gridlines, hover-only tooltip.
- **Daily Heatmap Grid:** Compact rounded day cells (`1..daysInMonth`) color-coded `Soft Mint` (`0 spend`) → `Emerald` (`low`) → `Amber` (`moderate`) → `Rose` (`high`).

---

## 8. Screen Architecture & Navigation

1. **Bottom Navigation (Mobile) / Left Sidebar (Desktop):**
   - `Home` | `History` | **`+` (Add)** | `Insights` | `Settings`
   - Sidebar **Tools** & Home quick pills provide direct access to **Categories & Channels** and **Recurring Bills & SIPs**.
2. **Home (`Dashboard`):**
   - Bento row: **Safe-to-Spend Today** gauge + 2×2 cashflow metrics | **Spend Pace vs Budget** chart.
   - Compact filter tab strip (`All`, `Expenses`, `Investing`, `Alerts`) + Quick pills (`Categories & Channels`, `Recurring`).
   - **Budget Envelopes:** Clean cards with category icon, progress bar (`emerald` / `amber` / `rose`), 2×2 metric inset (`Actual`, `Budget`, `Remaining / Overspent`, `Daily Pace`), and `Entries (N)` drill-down.
3. **History (`Ledger`):** Search bar, type/category filter chips, month selector, transaction list with merchant/sub-category/mood/split tags, edit/delete/restore.
4. **Add Entry (`+`):** Quick segmented type toggle (`Expense` / `Investment`), numeric amount input, category & payment channel chips, merchant & mood tag (`Essential`, `Joy`, `Regret`), plus SMS quick-paste parser.
5. **Insights (`Analytics Studio`):**
   - `Overview`: Category Donut Breakdown, Payment Channels bars, Financial Health Score + Factor Bars (`Savings`, `Budget`, `Investing`), Ranked Top Merchants & Sub-categories.
   - `Week & Month`: Daily Expense Heatmap, Week-Wise (`W1–W4`) Bars + `50 / 30 / 20` Allocation bar, 6-Month Grouped Bar Trend.
   - `Pro AI`: AI Spend Diagnosis banner, 2×2 Telemetry (`Forecast`, `Payday Spike`, `Weekday vs Weekend`, `Micro-Leaks`), Day-of-Week Burn Pattern (`Mon–Sun`), 80/20 Pareto Drivers, Transaction Ticket Mix (`Micro`, `Standard`, `High-Ticket`), Happiness ROI, Interactive Category XIRR Wealth Simulator.
6. **Settings (`Profile & Settings`):**
   - Strictly focused on Profile, Membership quick card (`Upgrade Plan`), and **collapsible accordion cards** for **Account Security**, **Push Notification Preferences & Quiet Hours**, **Financial & Budget Targets**, **Auto-Read Bank & UPI SMS**, **User Guide**, and **Sign Out**.
7. **Dedicated Sub-Pages (`← Back` Navigation):**
   - **Membership & Plans:** Clean tier cards (`Finley Starter` vs `Finley Pro Monthly` vs `Finley Pro Annual`), 14-day trial CTA, unified checkout without exposing payment partner branding (`Subscribe Now`).
   - **Recurring Bills & SIPs:** Monthly burn stats + active tracker cards + add/toggle/delete flow.
   - **Categories & Channels:** Payment channels + category budget editor + sub-category manager.
