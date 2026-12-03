<div align="center">
  <img src="./public/logo-mark.png" alt="Daily Life Tracker logo" width="76" />
  <h1>Daily Life Tracker</h1>
  <p>
    A full-stack personal dashboard for tracking monthly expenses in BDT, daily routines,
    university class schedules, cloud notes, live weather, and tech news.
  </p>

  <p>
    <a href="https://daily-life-trackers.netlify.app/" target="_blank" rel="noopener noreferrer"><strong>Live Demo</strong></a>
    &nbsp;·&nbsp;
    <a href="#screenshots">Screenshots</a>
    &nbsp;·&nbsp;
    <a href="#architecture-notes">Architecture</a>
    &nbsp;·&nbsp;
    <a href="#local-setup">Local Setup</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-18-149eca?style=flat-square&logo=react&logoColor=white" alt="React 18" />
    <img src="https://img.shields.io/badge/TypeScript-5.5-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Vite-5-646cff?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Supabase-Postgres-3ecf8e?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
    <img src="https://img.shields.io/badge/Firebase-Auth-ffca28?style=flat-square&logo=firebase&logoColor=black" alt="Firebase Auth" />
  </p>
</div>

---

<p align="center">
  <img src="./docs/screenshots/dashboard-light.png" alt="Daily Life Tracker Dashboard" width="100%" />
</p>

## Overview

I built **Daily Life Tracker** to keep my everyday personal tracking in one lightweight app instead of splitting finances, class timetables, daily habits, and notes across separate tools. It supports Google sign-in with cloud sync through Supabase, along with a one-click **Demo Mode** so anyone reviewing the live link can try every feature with realistic sample data without creating an account.

**Live URL:** [https://daily-life-trackers.netlify.app/](https://daily-life-trackers.netlify.app/)

---

## Features

### Dashboard Overview
- Real-time summary cards for remaining monthly balance, current-month spending (with month-over-month delta), daily routine progress, and cloud note counts.
- 7-day spending trend area chart and an interactive **Today's Focus** checklist synced directly with the Routine module.
- Responsive layout with compact 2x2 metric grids on mobile viewports and a collapsible sidebar drawer.

### Expense Tracker & Monthly Wallet
- **Monthly Wallet (`BDT ৳`):** Set an initial monthly balance, log mid-month top-ups (salary, allowance, freelance income), and carry over leftover funds from the previous month with a single-use rollover guard.
- **Pacing & Safe Daily Limit:** Automatically calculates remaining balance, budget usage percentage, wallet health status (`On Track`, `Watch Pace`, `Low Balance`), and a daily safe-to-spend target based on remaining days in the month.
- **Interactive Analytics:** Switch between a **Daily Trend** bar chart (with a dashed safe-limit reference line) and a **Balance Burn-Down** dual area chart, paired with an interactive **Category Distribution** donut chart that cross-filters the transaction list on click.
- **Ledger & Exports:** Full create/edit/delete support across 20+ preset or custom categories, Bangladesh payment methods (`Cash`, `bKash`, `Nagad`, `Card / Bank`), optional notes, multi-facet search/filters, CSV export, and printable PDF reports.
- **Built-in Calculator & Multi-Category Entry:** Expandable inline calculator inside the Add Expense modal (supporting direct math expressions like `60+100+100` without `eval`) with per-category summary bars, automatic merging of matching categories, live wallet-balance preview, and single-request batch saving.

### Daily Routine & Weekly Class Schedule
- Time-ordered daily habit checklist with completion progress bar, in-place task editing, and a one-click daily reset.
- Interactive **7-day university class schedule grid** (`08:00–19:00`) positioned proportionally by start/end times with room numbers, section tags, and deterministic color coding per course.

### Cloud Notes
- Create, read, edit, and delete notes synced per user in Supabase.
- Live title/content search, word and character counts, one-click clipboard copy, and a focused reader modal.

### Weather Forecast & Tech News
- **Weather:** Current conditions, wind speed, humidity, atmospheric pressure, visibility, and 5-day forecast via OpenWeatherMap, with quick city presets and debounced geocoding autocomplete.
- **Tech News:** Live stories across 8 topics (`Technology`, `AI & ML`, `Web Dev`, `Productivity`, `UI & Design`, `Cybersecurity`, `Science`, `Startups`) backed by public DEV.to and Hacker News feeds (with optional support for The Guardian API).

### Light / Dark Theme & Demo Sandbox
- Clean light theme by default with a persistent dark theme toggle (`localStorage` + pre-paint theme script to avoid flash of wrong theme).
- Full interactive **Demo Mode** stored in `sessionStorage` so visitors can add expenses, check off routines, and edit notes without authenticating.

---

## Screenshots

### Expense Tracker: Monthly Wallet, Analytics & Dark Mode

<p align="center">
  <img src="./docs/screenshots/expenses-wallet-light.png" alt="Monthly Wallet and Spending KPIs in Light Mode" width="100%" />
</p>

| Interactive Charts & Transaction Filters | Dark Theme |
| :---: | :---: |
| <img src="./docs/screenshots/expenses-analytics-light.png" alt="Daily Trend Bar Chart and Category Donut Chart" width="100%" /> | <img src="./docs/screenshots/expenses-dark.png" alt="Expense Tracker in Dark Mode" width="100%" /> |

<p align="center">
  <img src="./docs/screenshots/expense-calculator-modal.png" alt="Add New Expense Modal with Expandable Calculator and Multi-Category Breakdown" width="92%" />
</p>

### Routine Checklist, Weekly Class Schedule & Cloud Notes

| Daily Routine Checklist | Weekly Class Schedule Grid |
| :---: | :---: |
| <img src="./docs/screenshots/routine-light.png" alt="Daily Routine Checklist" width="100%" /> | <img src="./docs/screenshots/schedule-light.png" alt="Weekly University Class Schedule" width="100%" /> |

<p align="center">
  <img src="./docs/screenshots/notes-light.png" alt="Cloud Notes Workspace" width="100%" />
</p>

### Live Weather & Tech News

| Weather Forecast (Dhaka & Global Cities) | Tech & Innovation News |
| :---: | :---: |
| <img src="./docs/screenshots/weather-light.png" alt="Weather Forecast Page" width="100%" /> | <img src="./docs/screenshots/news-light.png" alt="Tech News Feed" width="100%" /> |

### Mobile Responsive Design (2x2 Compact Bento Layout)

<p align="center">
  <img src="./docs/screenshots/mobile-dashboard.png" alt="Mobile Dashboard View" width="280" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="./docs/screenshots/mobile-expenses.png" alt="Mobile Expense Tracker View" width="280" />
</p>

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript 5.5, React Router DOM v6 |
| **Styling** | Tailwind CSS 3.4, CSS Custom Properties (Light / Dark tokens) |
| **Charts & Icons** | Recharts, Lucide React, date-fns |
| **Authentication** | Firebase Authentication (Google Sign-In popup + redirect fallback) |
| **Database** | Supabase PostgreSQL (`@supabase/supabase-js`) |
| **External APIs** | OpenWeatherMap API, DEV.to API, Hacker News Algolia API, The Guardian API (optional) |
| **Build & Hosting** | Vite 5 (manual vendor chunk splitting), Netlify |

---

## Architecture Notes

- **Dual-source data hooks:** Domain hooks (`useExpenses`, `useBudgets`, `useNotes`, `useRoutines`, `useCourses`) abstract persistence behind a single API. Signed-in sessions read and write to Supabase PostgreSQL filtered by `user_id`, while Demo Mode mirrors identical CRUD behavior inside `sessionStorage`.
- **Graceful fallback handling:** `useBudgets` and `useExpenses` handle older schemas or unmigrated optional columns (`note`, `payment_method`, `monthly_budgets`) by falling back to `localStorage` so the UI never breaks if a database migration hasn't been applied yet.
- **Export sanitization:** CSV exports escape spreadsheet formula prefixes (`=`, `+`, `-`, `@`) to prevent CSV formula injection, and printable HTML/PDF reports escape all user-supplied text before rendering into a print window.
- **Request hygiene:** City autocomplete and news search inputs are debounced (`300ms–350ms`) and cancel in-flight requests via `AbortController` on unmount or query change.
- **Bundle splitting:** `vite.config.ts` splits React, Recharts, Firebase, and Supabase into separate vendor chunks for faster repeat page loads and caching.

---

## Project Structure

```text
├── docs/screenshots/              # Application screenshots for documentation
├── public/                        # Static assets (logo, favicon, _redirects)
├── src/
│   ├── components/
│   │   ├── AuthButton.tsx         # Sidebar auth state, profile & sign-in controls
│   │   ├── AuthGuard.tsx          # Protected route gate with Google Auth & Demo CTA
│   │   ├── ExpenseAnalyticsDeck.tsx # Daily trend, balance burn-down & category donut
│   │   ├── ExpenseModal.tsx       # Multi-category expense composer & batch saver
│   │   ├── InlineCalculator.tsx   # Expandable arithmetic keypad inside the modal
│   │   └── Layout.tsx             # Responsive sidebar shell, topbar & theme switch
│   ├── contexts/                  # AuthContext & ThemeContext providers
│   ├── data/demoData.ts           # Realistic sample records for Demo Mode
│   ├── hooks/                     # Data hooks (expenses, budgets, notes, routines, courses)
│   ├── lib/                       # Firebase & Supabase client initialization
│   ├── pages/                     # Dashboard, Expenses, Routine, Notes, Weather, News
│   ├── utils/                     # BDT formatters, safe arithmetic parser, CSV/HTML escaping
│   ├── App.tsx                    # Route configuration
│   └── index.css                  # Light/dark CSS variables & reusable UI classes
├── index.html
├── netlify.toml                   # Netlify build & SPA redirect rules
├── supabase-complete-setup.sql    # PostgreSQL schema, indexes & RLS notes
├── .env.example
└── vite.config.ts
```

---

## Local Setup

### Prerequisites
- Node.js 18+ and npm
- A [Supabase](https://supabase.com/) project
- An [OpenWeatherMap](https://openweathermap.org/api) API key (for the Weather module)

### 1. Clone & install dependencies

```bash
git clone https://github.com/MdDaudIbrahim/Daily-Life-Tracker.git
cd Daily-Life-Tracker
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
VITE_OPENWEATHER_API_KEY=your-openweather-api-key

# Optional: defaults to public DEV.to & Hacker News feeds if omitted
VITE_GUARDIAN_API_KEY=
```

> Never put a Supabase `sb_secret_*` key in any `VITE_*` client variable.

### 3. Initialize Supabase tables

Open your Supabase Dashboard → **SQL Editor**, paste the contents of [`supabase-complete-setup.sql`](./supabase-complete-setup.sql), and run it. This creates the `expenses`, `monthly_budgets`, `notes`, `routines`, and `courses` tables along with indexes and Row Level Security enabled.

### 4. Start the development server

```bash
npm run dev
```

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the local Vite development server |
| `npm run build` | Build the production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint across TypeScript and React files |

---

## Deployment (Netlify)

The repository includes [`netlify.toml`](./netlify.toml) and `public/_redirects` to route all client-side paths cleanly to `index.html`.

1. Connect the GitHub repository in Netlify (build command: `npm run build`, publish directory: `dist`).
2. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_OPENWEATHER_API_KEY` under **Site configuration → Environment variables**.
3. Add your deployed domain (e.g., `daily-life-trackers.netlify.app`) under **Firebase Console → Authentication → Settings → Authorized domains** so Google sign-in works in production.

---

## Author

**Md. Daud Ibrahim**
- Portfolio: [daudibrahim.com](https://daudibrahim.com/)
- GitHub: [@MdDaudIbrahim](https://github.com/MdDaudIbrahim)
