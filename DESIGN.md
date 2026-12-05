# Design System Specification (`DESIGN.md`): CrisisSense

> [!IMPORTANT]
> **Strict Governance Rule:** Every UI component, screen, and style built for CrisisSense **must follow this file strictly**. Do **not** invent new HEX colors, font families, border radii, or spacing tokens outside those defined in this document. `PRD.md` is the functional source of truth; `DESIGN.md` is the visual and interaction source of truth.

---

## 1. Brand Feel & Design Principles

### Brand Feel
**"Calm Tactical Clarity"** — Designed for sleep-deprived control-room operators working at 02:00 AM during a cyclone. High contrast, zero visual clutter, crisp typographic hierarchy, and unmistakable urgency coding so life-safety signals stand out instantly without inducing visual fatigue.

### 3 Core Design Principles
1. **Signal Over Noise:** Every pixel on a triage card earns its place. Urgency tier, human-readable `reason`, verification status, and extracted facts are scannable in under 2 seconds.
2. **Honesty in Uncertainty:** Missing or low-confidence data (`location: unknown`, `Needs human verification`, `Fallback Mode`) is styled as clearly as critical alerts—never hidden or smoothed over.
3. **Safe Under Pressure:** Primary actions (`Confirm`, `Edit`, `Reject`) have generous touch targets (`>= 40px`), clear focus rings, and unambiguous labels so operators never mis-click on desktop or mobile.

---

## 2. Color Palette (Light & Dark Mode)

All semantic, surface, text, and urgency states **must** reference only the HEX tokens below.

### 2.1 Light Mode Tokens (`[data-theme="light"]`)

| Token Name | HEX | Usage |
|---|---|---|
| `--color-primary` | `#1D4ED8` | Primary CTA buttons, active nav links, focus rings |
| `--color-primary-hover` | `#1E40AF` | Primary button hover state |
| `--color-secondary` | `#475569` | Secondary buttons, metadata labels, subtle icons |
| `--color-secondary-hover` | `#334155` | Secondary button hover state |
| `--color-background` | `#F8FAFC` | Page canvas background |
| `--color-surface` | `#FFFFFF` | Cards, tables, modals, top navbar |
| `--color-surface-subtle` | `#F1F5F9` | Table headers, input fills, raw-text quotes |
| `--color-border` | `#CBD5E1` | Card borders, dividers, input borders |
| `--color-text` | `#0F172A` | Primary headings and body copy |
| `--color-text-muted` | `#475569` | Timestamps, secondary metadata, helper copy |
| `--color-success` | `#15803D` | Confirmed status, verified location pin, Low urgency/ok |
| `--color-success-bg` | `#DCFCE7` | Success badge & toast background |
| `--color-warning` | `#B45309` | High urgency, Needs human verification, Fallback banner |
| `--color-warning-bg` | `#FEF3C7` | Warning badge, verification banner & toast background |
| `--color-error` | `#B91C1C` | Critical urgency, Reject action, API/validation errors |
| `--color-error-bg` | `#FEE2E2` | Critical badge, error alert & prototype banner tint |

### 2.2 Dark Mode Tokens (`[data-theme="dark"]` — Default for Control Room)

| Token Name | HEX | Usage |
|---|---|---|
| `--color-primary` | `#3B82F6` | Primary CTA buttons, active nav links, focus rings |
| `--color-primary-hover` | `#60A5FA` | Primary button hover state |
| `--color-secondary` | `#94A3B8` | Secondary buttons, metadata labels, subtle icons |
| `--color-secondary-hover` | `#CBD5E1` | Secondary button hover state |
| `--color-background` | `#0B1120` | Deep slate-navy control-room canvas |
| `--color-surface` | `#111827` | Cards, tables, modals, top navbar |
| `--color-surface-subtle` | `#1E293B` | Table headers, input fills, raw-text quotes |
| `--color-border` | `#334155` | Card borders, dividers, input borders |
| `--color-text` | `#F8FAFC` | Primary headings and body copy |
| `--color-text-muted` | `#94A3B8` | Timestamps, secondary metadata, helper copy |
| `--color-success` | `#22C55E` | Confirmed status, verified location pin |
| `--color-success-bg` | `#052E16` | Success badge & toast background |
| `--color-warning` | `#F59E0B` | High urgency, Needs human verification, Fallback banner |
| `--color-warning-bg` | `#451A03` | Warning badge, verification banner & toast background |
| `--color-error` | `#EF4444` | Critical urgency, Reject action, API/validation errors |
| `--color-error-bg` | `#450A0A` | Critical badge, error alert & prototype banner tint |

### 2.3 Urgency Tier Mapping (Uses Existing Palette Only)
- **Critical:** Border/Accent `--color-error`, Badge Fill `--color-error-bg`, Text `--color-error`
- **High:** Border/Accent `--color-warning`, Badge Fill `--color-warning-bg`, Text `--color-warning`
- **Medium:** Border/Accent `--color-primary`, Badge Fill `--color-surface-subtle`, Text `--color-primary`
- **Low:** Border/Accent `--color-secondary`, Badge Fill `--color-surface-subtle`, Text `--color-text-muted`

---

## 3. Typography

### Font Families
- **UI & Latin Sans (`--font-sans`):** `'Inter', 'Noto Sans Devanagari', 'Noto Sans Bengali', system-ui, -apple-system, sans-serif`
- **Monospace (`--font-mono`):** `'JetBrains Mono', ui-monospace, SFMono-Regular, monospace` *(Strictly for Incident IDs, timestamps, confidence percentages, masked PII tokens, and JSON/trace logs)*

### Size Scale, Weights & Line Heights

| Token | Size (`rem` / `px`) | Weight | Line Height | Usage |
|---|---|---|---|---|
| `--text-xs` | `0.75rem` / `12px` | `500` / `600` | `1.33` (`16px`) | Badges, timestamps, prototype disclaimer text |
| `--text-sm` | `0.875rem` / `14px` | `400` / `500` | `1.43` (`20px`) | Table cells, metadata chips, secondary labels, helper text |
| `--text-base` | `1rem` / `16px` | `400` / `500` | `1.50` (`24px`) | Citizen message text, `reason` explanation, form inputs |
| `--text-lg` | `1.125rem` / `18px` | `600` | `1.44` (`26px`) | Card titles, modal titles |
| `--text-xl` | `1.25rem` / `20px` | `600` | `1.40` (`28px`) | Section headings |
| `--text-2xl` | `1.5rem` / `24px` | `700` | `1.33` (`32px`) | Page titles, KPI metric numbers |
| `--text-3xl` | `1.875rem` / `30px` | `700` | `1.20` (`36px`) | Login hero title, Trust accuracy headline figure |

---

## 4. Spacing, Border Radius, Shadows & Breakpoints

### Spacing Scale (`4px` Base)
`4px` (`space-1`), `8px` (`space-2`), `12px` (`space-3`), `16px` (`space-4`), `20px` (`space-5`), `24px` (`space-6`), `32px` (`space-8`), `48px` (`space-12`), `64px` (`space-16`).

### Border Radius
- `--radius-sm`: `4px` (Badges, status pills, small tags)
- `--radius-md`: `8px` (Buttons, inputs, table containers, toasts)
- `--radius-lg`: `12px` (Triage cards, modals, panels)
- `--radius-full`: `9999px` (Avatar chips, circular status dots)

### Shadows
- **Light Mode:**
  - `--shadow-sm`: `0 1px 2px 0 rgba(15, 23, 42, 0.06)`
  - `--shadow-md`: `0 4px 12px -2px rgba(15, 23, 42, 0.10)`
  - `--shadow-lg`: `0 16px 32px -4px rgba(15, 23, 42, 0.16)`
- **Dark Mode:**
  - `--shadow-sm`: `0 1px 2px 0 rgba(0, 0, 0, 0.35)`
  - `--shadow-md`: `0 4px 12px -2px rgba(0, 0, 0, 0.50)`
  - `--shadow-lg`: `0 16px 32px -4px rgba(0, 0, 0, 0.70)`

### Breakpoints (Mobile-First)
- `sm`: `640px` (Large phones / landscape mobile)
- `md`: `768px` (Tablets — 2-column filters, bottom-bar collapses to top nav)
- `lg`: `1024px` (Control-room laptops — split-pane intake + queue)
- `xl`: `1280px` (Command monitors — max container width `1360px`)

---

## 5. Component Specifications (All Required States)

Every interactive component specifies: **Default**, **Hover**, **Focus**, **Disabled**, **Loading**, and **Error**.

### 5.1 Buttons (`Primary`, `Secondary`, `Danger`, `Ghost`)
- **Geometry:** Height `40px` (`44px` on touch/mobile), horizontal padding `16px`, radius `--radius-md`, font `--text-sm` weight `600`, icon gap `8px`.
- **States:**
  - **Default:** Primary uses `--color-primary` bg + `#F8FAFC` text; Secondary uses `--color-surface-subtle` bg + `--color-border` 1px border + `--color-text`; Danger uses `--color-error` bg + `#F8FAFC` text; Ghost uses transparent bg + `--color-text`.
  - **Hover:** Primary shifts to `--color-primary-hover`; Secondary shifts border to `--color-secondary`; Danger darkens opacity `0.90`; Ghost uses `--color-surface-subtle`.
  - **Focus:** `2px solid --color-primary` outline with `2px` offset (`outline-offset: 2px`) in both themes.
  - **Disabled:** `opacity: 0.50`, `cursor: not-allowed`, pointer events suppressed.
  - **Loading:** Inline `16px` spinner replaces leading icon, label changes to active gerund (e.g., `"Triaging..."`), button remains `disabled` with `aria-busy="true"`.
  - **Error:** Brief shake/border `--color-error` on failed submit paired with inline message or Error Toast.

### 5.2 Inputs, Textareas & Selects
- **Geometry:** Min height `40px` (textarea min `112px`), padding `10px 12px`, radius `--radius-md`, bg `--color-surface-subtle`, border `1px solid --color-border`, font `--text-base`.
- **States:**
  - **Default:** `1px solid --color-border`, placeholder `--color-text-muted`.
  - **Hover:** Border shifts to `--color-secondary`.
  - **Focus:** Border `--color-primary`, `2px` focus ring `--color-primary` at `outline-offset: 1px`.
  - **Disabled:** `opacity: 0.55`, bg `--color-background`, `cursor: not-allowed`.
  - **Loading:** Right-aligned subtle spinner inside input (e.g., during search/geocode lookup) + `aria-busy="true"`.
  - **Error:** Border `1.5px solid --color-error`, helper error text below in `--color-error` (`--text-xs`) linked via `aria-describedby`.

### 5.3 Triage Queue Cards
- **Anatomy:** Left `4px` urgency accent bar + Header (`Urgency Badge`, `Incident ID`, `Detected Language`, `Confidence %`, `Needs Human Verification` pill if flagged) + Body (`Reason` callout box, masked citizen quote, structured entity grid: `Location` / `Unknown`, `People`, `Injuries`, `Resources`, `Duplicate Count`) + Footer (`Confirm`, `Edit`, `Reject` buttons + `Inspect Trace` link).
- **States:**
  - **Default:** `--color-surface` bg, `1px solid --color-border`, `--shadow-sm`.
  - **Hover:** Border shifts to `--color-secondary`, `--shadow-md`.
  - **Focus:** `2px solid --color-primary` outline when navigated via keyboard (`Tab` / `J`/`K`).
  - **Disabled:** While an action is locked by another supervisor or archived (`opacity: 0.60`, actions disabled).
  - **Loading:** Skeleton shimmer using `--color-surface-subtle` pulse blocks matching card proportions.
  - **Error:** Inline error strip at card footer (`--color-error-bg` + `--color-error` text) with `"Retry"` button if verification API fails.

### 5.4 Modals & Drawers (Edit Verification Modal / Trace Drawer)
- **Geometry:** Max width `640px` (modal) or `520px` (right drawer), full-screen sheet on `< 640px`. Bg `--color-surface`, border `1px solid --color-border`, radius `--radius-lg`, `--shadow-lg`, backdrop `rgba(11, 17, 32, 0.72)`.
- **States:**
  - **Default:** Open with focus trapped inside modal; `Esc` closes unless unsaved changes prompt appears.
  - **Hover / Focus:** Interactive controls inside follow Button/Input specs; Close (`X`) button `40x40px` with visible focus ring.
  - **Disabled:** Backdrop click disabled during active mutation.
  - **Loading:** Modal body shows skeleton or submit button enters Loading state while saving `Edit` payload.
  - **Error:** Top inline error banner inside modal (`--color-error-bg` + `--color-error`) preserving user's edited form inputs.

### 5.5 Navbar & Persistent Prototype Banner
- **Prototype Banner (Sticky Top, Height `32px` min):** `--color-warning-bg` bg, `1px` bottom border `--color-warning`, text `--color-warning` (`--text-xs`, weight `600`): *"PROTOTYPE NOTICE: Decision-support simulation only — not a real emergency service. Never auto-dispatches."*
- **Navbar (Height `60px`):** `--color-surface` bg, bottom border `1px solid --color-border`. Left: CrisisSense mark + Nav links (`Queue`, `Ingest`, `Map`, `Trust`, `Audit`). Right: AI Health Pill (`Gemini Live` / `Fallback Active`), Theme Toggle (`Dark/Light`), Locale Toggle (`EN/HI/BN`), Operator Role Badge + Logout.
- **States:**
  - **Default:** Inactive links `--color-text-muted`; active route `--color-primary` with `2px` bottom indicator.
  - **Hover:** Link text shifts to `--color-text`; surface subtle highlight.
  - **Focus:** `2px solid --color-primary` ring.
  - **Disabled:** Unimplemented/role-restricted links hidden or marked disabled with tooltip.
  - **Loading:** Health pill pulses softly while checking `/api/v1/health`.
  - **Error:** Health pill switches to `--color-warning-bg` / `--color-error-bg` (`AI Degraded — Fallback Active`).

### 5.6 Tables (Audit Log & Trust Benchmark Table)
- **Geometry:** Full-width container with horizontal scroll on mobile, row height `48px`, header `--color-surface-subtle` (`--text-xs` uppercase), borders `1px solid --color-border`.
- **States:**
  - **Default:** `--color-surface` rows, monospace for IDs and timestamps.
  - **Hover:** Row background shifts to `--color-surface-subtle`.
  - **Focus:** Row or cell action button shows `2px solid --color-primary` outline.
  - **Disabled:** Non-interactive archived rows dimmed (`opacity: 0.60`).
  - **Loading:** 6-row skeleton table shimmer.
  - **Error:** Centered error state row with `--color-error` icon and `"Reload Table"` button.

### 5.7 Toasts (Notifications)
- **Geometry:** Bottom-right stack on desktop (`360px` width), top-center on mobile. Radius `--radius-md`, `--shadow-md`, `role="status"` or `role="alert"`.
- **Variants & States:**
  - **Success (`--color-success-bg` / `--color-success`):** e.g., *"Incident #CS-1042 confirmed and logged."*
  - **Warning (`--color-warning-bg` / `--color-warning`):** e.g., *"Gemini API timeout — switched to Fallback Engine."*
  - **Error (`--color-error-bg` / `--color-error`):** e.g., *"Failed to save verification. Please retry."*
  - **Hover / Focus:** Auto-dismiss timer (`5s`) pauses on hover or keyboard focus; close `X` button always focusable.
  - **Disabled / Loading:** Not applicable (transient notification; loading actions use inline spinners or progress toasts).

---

## 6. Page Layouts (Every Screen in `PRD.md`)

### 6.1 `/login` — Operator Authentication Screen
- **Layout:** Centered single-column card (`max-width: 420px`) over `--color-background`. Persistent prototype banner at very top.
- **Blocks:** CrisisSense logo & subtitle → Sign-In / Sign-Up tab switcher → Email & Password inputs → Submit button (`Primary`) → Secondary Magic Link / Reset link → Role-scope notice.

### 6.2 `/` — Live Triage Command Queue (Primary Workspace)
- **Layout:** Prototype Banner → Sticky Navbar → KPI Strip (`4` compact cards: `Critical Open`, `Needs Verification`, `Merged Duplicates`, `AI Mode`) → Filter & Sort Toolbar (`Urgency`, `Verification Status`, `Language`, `Search`) → Single-column ranked card stack (`max-width: 1040px`) or 2-column split on `xl` (Queue list left `65%`, Quick Intake / Selected Preview right `35%`).
- **Mobile (`< 768px`):** KPI strip collapses to `2x2` grid; filters collapse into a `"Filters"` drawer button; card actions stack cleanly.

### 6.3 `/ingest` — Single & Bulk Message Intake Screen
- **Layout:** 2-column (`lg+`) or stacked (`< lg`):
  - **Left (`60%`):** Mode Tabs (`Single Message`, `Bulk Paste / CSV-JSON`, `Voice Relay [Later]`, `Simulate Night [Later]`) → Textarea / Dropzone → Security note (*"PII auto-masked; HTML stripped"*) → `"Analyze & Queue"` primary button.
  - **Right (`40%`):** Live Extraction Preview showing schema fields (`language`, `location` or `null`, `people_count`, `injuries`, `resources_needed`, `urgency`, `confidence`, `reason`) + `"Go to Queue"` CTA.

### 6.4 `/incidents/[id]` — Incident Detail, Edit Verification & Agent Trace View
- **Layout:** Breadcrumb (`← Back to Queue`) → Top Action Header (`Incident ID`, `Urgency`, `Verification Status`, `Confirm / Edit / Reject` buttons) → 2-column grid (`lg+`):
  - **Left:** Editable Structured Fields Panel + Masked Message & Merged Duplicates List (`N` reports) + Advisory Team & Resource Suggestions Panel (with explicit *"Advisory Only — Never Auto-Dispatched"* badge).
  - **Right:** 5-Agent Pipeline Trace Accordion (`Extractor → Prioritizer → Deduper → Planner → Auditor` with prompt versions & latency) + Verification Audit History.

### 6.5 `/map` — Verified-Locations Incident Map (Later)
- **Layout:** Full-height workspace minus Navbar (`calc(100vh - 92px)`). Top alert bar showing exact count: *"Plotting X verified incidents. Y incidents with missing/unverified locations are excluded from map and remain in Queue."* Left/Bottom list of plotted verified pins + Map canvas with color-coded urgency markers (`--color-error`, `--color-warning`, `--color-primary`, `--color-secondary`).

### 6.6 `/trust` — Trust, Evaluation & Prompt Versions Panel (Later)
- **Layout:** Header with `"Run Benchmark Evaluation"` button → 4 KPI cards (`Schema Validity %`, `Urgency Accuracy %`, `Hallucination Rate %`, `Fallback Rate %`) → Active Prompt Versions Table (`Extractor`, `Prioritizer`, `Deduper`, `Planner`, `Auditor`) → Benchmark Failure/Edge-Case Inspector Table.

### 6.7 `/audit` — Audit Log & Governance Screen (V2)
- **Layout:** Filter bar (`Actor`, `Action: CONFIRM/EDIT/REJECT`, `Date Range`) → Responsive Audit Log Table (`Timestamp`, `Incident ID`, `Operator`, `Action`, `Changed Fields Summary`, `Reason/Note`) → Pagination footer.

---

## 7. Accessibility Rules (WCAG 2.1 AA Mandatory)

1. **Contrast:** All body text and button labels must maintain `>= 4.5:1` contrast; large text (`>= 18px` bold or `24px` regular) and UI borders/icons `>= 3.0:1`. Never rely on color alone for urgency—pair every urgency color with an explicit text label (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`) and icon.
2. **Focus Rings:** Never use `outline: none` without a `2px solid --color-primary` visible `:focus-visible` ring and `2px` offset.
3. **Keyboard Navigation:** Full keyboard operation (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Esc` to close modals/drawers). Skip-to-main-content link as the first focusable element on every page.
4. **Screen Readers & Live Regions:** New incoming queue items announce politely via `aria-live="polite"`; critical API errors or verification failures announce via `role="alert"`. Every form field has a programmatic `<label>`.
5. **Motion & Touch:** Respect `prefers-reduced-motion: reduce` (disable card pulse/transitions). Minimum interactive hit target `40x40px` (`44x44px` on mobile).
