# CampusGrid

**CampusGrid** is a personal academic and campus-life analytics web application built for first-year B.Tech (CSE) students at **Poornima Institute of Engineering and Technology (PIET), Jaipur** under the **2026–27 Autonomous Scheme**. Designed with a flat 1-click dark UI (`#070709` obsidian canvas, `#101013` cards, `#10B981` emerald accents) and mobile-first responsiveness, it brings daily academic tracking, dining updates, and deep-focus sessions into one workspace.

## Key Features

- **Attendance & Analytics:**
  - Tracks attendance against the **75% eligibility cutoff** with exact percentages (`1 decimal place`), safe/borderline/detention-risk counts, and `Can Skip` / `Attend` indicators.
  - Supports **TCS iON (`mION`)** ingestion via **1-Click Bookmarklet**, **Chrome Extension**, and **Smart Paste**, plus weekly timetable auto-marking and a **Leave Simulator** (`1–7` missed days) and **Theory vs. Lab** breakdown.
- **PIET 2026–27 Scheme, Syllabus & SGPA Engine:**
  - Models the 23-credit Semester I & II structure along with mandatory non-credit courses (`CRT002`, `VAC-CPP`, `VAC-WEB`), excluding `TUTOR001`.
  - Enforces official assessment splits (**40 IA + 60 ETE** for Theory; **60 IA + 40 ETE** for Labs/Foundation) with a **Required ETE Target Forecaster**, weighted SGPA calculation, and interactive unit/experiment checklists.
- **Full-Screen Pomodoro Focus Studio:**
  - Distraction-free viewport (`100dvh`) timer with customizable focus/break durations, syllabus unit linking, micro-goal checklist, keyboard shortcuts (`Space`, `+`, `F`, `Esc`), and built-in **Web Audio API** soundscapes (`Rain`, `Brown Noise`, `Deep Drone`).
- **Poornima Hostel Mess Menu (`/api/mess-menu`):**
  - Fetches live mess dining meals with `Winter` and `Summer` timing toggles, campus/day filtering, and an `Up Next` / `Serving Now` highlight banner.
- **Cloud Persistence & Mobile PWA:**
  - Backed by **Supabase** (Authentication + PostgreSQL with Row Level Security) and installable as a mobile home-screen web app.

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, Lucide React, Recharts
- **Backend & Auth:** Supabase (PostgreSQL + RLS + Auth)
- **Serverless / Dev API:** `/api/mess-menu` endpoint & SPA rewrites for Vercel deployment
- 
