# QbitForce Q Bench Learning (frontend)

React + Vite + Tailwind CSS v4, in plain **JavaScript (JSX)**.

The layout follows IBM Quantum Learning: a dark platform bar ("QbitForce **Q Bench Learning**", Search, Sign in)
with a tab row underneath. There is only one course for now, so the home page **is** the Q Bench course page:

1. **3D workstation tour**: scroll to go inside the bench, each part labelled. It ends with a "Start reading" bar.
2. **Textbook reader**: seven numbered chapters read top to bottom, with a sticky contents list, a reading
   progress bar, numbered figures and tables, "Key idea" boxes, and a "Next chapter" link after each chapter:
   1 The workstation · 2 Simulate, fabricate, measure · 3 From layout to chip · 4 The 3-tier program ·
   5 In the kit · 6 Set up your computer (Install Python and Qiskit, OS tabs) · 7 Test your setup (3 scripts + troubleshooting)
3. **Enroll**: Pro plan and college license

## Run locally

Requires **Node.js 20.19+** (22 LTS recommended).

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command                  | What it does                                                                        |
| ------------------------ | ----------------------------------------------------------------------------------- |
| `npm run dev`            | Dev server with hot reload. `/api/*` is proxied to Spring Boot on `localhost:8080`. |
| `npm run build`          | Production build to `dist/` (static files for S3 + CloudFront or Nginx).            |
| `npm run preview`        | Serves the production build on port 4173.                                           |

## Folder structure

```
qbitforce-learning-web/
├─ index.html
├─ package.json
├─ vite.config.js              React + Tailwind plugins, /api proxy
├─ jsconfig.json               editor settings for JSX
├─ .env                        VITE_API_URL only, never a secret
├─ public/
│  └─ assets/                  images, one folder per section
│     ├─ brand/                logo, favicon
│     └─ home/
│        ├─ hero/
│        ├─ courses/
│        ├─ workflow/
│        └─ portal/
└─ src/
   ├─ main.jsx
   ├─ index.css               design tokens and base styles
   ├─ app/App.jsx             providers + router
   ├─ api/                    every backend call
   │  ├─ client.js            fetch wrapper, tokens, ApiError
   │  ├─ queries.js           React Query hooks for public and student data
   │  └─ reportDownload.js    CSV downloads
   ├─ data/                   static content and constants
   │  ├─ site.js              name, nav, footer links, contact email
   │  ├─ homeDefaults.js      home sections used when the admin content is empty
   │  ├─ seriesUtils.js       course series labels and sorting
   │  ├─ tourStages.js        3D tour script
   │  └─ feedbackReasons.js
   ├─ pages/                  one folder per page; page-only parts live in its components/
   │  ├─ home/  courses/  modules/  labs/  enquiry/  contact/
   │  ├─ login/  auth/  student/  bench-tour/  not-found/
   │  ├─ admin/               admin app (AdminApp.jsx + pages, components/)
   │  └─ college/             college app (CollegeApp.jsx + pages, components/)
   └─ shared/                 used by more than one page
      ├─ auth/
      ├─ components/          incl. bench/ (3D scene and chip drawing)
      ├─ hooks/
      ├─ layout/              header, footer, site layout
      └─ video.js
```

**Rule for new code:** API calls go in `src/api/`, static data in `src/data/`, a page and its parts under
`src/pages/<page>/` (parts in `components/`), shared pieces under `src/shared/`, and images under
`public/assets/<section>/`.
Keep file names unique ignoring capitals (Windows treats `chipLayout.js` and `ChipLayout.jsx` as the same file).

## Editing content

Course modules and media are edited in the admin UI and stored by the backend (not local Markdown/JSON).

| To change                                      | Edit                                         |
| ---------------------------------------------- | -------------------------------------------- |
| Company / product name, nav, contact email     | `src/data/site.js`                           |
| Home section fallback text                     | `src/data/homeDefaults.js`                   |
| Home images                                    | `public/assets/home/<section>/`              |
| 3D tour part names and text, camera positions  | `src/data/tourStages.js`                     |
| Chip design                                    | `src/shared/components/bench/chipGeometry.js` |
| Colours and fonts                              | `src/index.css` (`@theme`)                   |

## Design tokens

| Token                                | Hex                                        | Use                                               |
| ------------------------------------ | ------------------------------------------ | ------------------------------------------------- |
| `shell` / `shell-2`                  | `#0b1020` / `#121a33`                      | Top bar / tab row and code blocks                 |
| `navy`                               | `#0f1a8c`                                  | Headings, primary buttons, links                  |
| `signal`                             | `#e3160b`                                  | Q mark, laser, active tab, labels (use sparingly) |
| `ink` / `mute`                       | `#0b1240` / `#4a5272`                      | Body / secondary text                             |
| `surface` / `card` / `soft` / `line` | `#f2f4f8` / `#fff` / `#e8ecf4` / `#dce1eb` | Backgrounds and borders                           |

Fonts are self-hosted: Inter Tight (headings), Inter (text), JetBrains Mono (code).

## Quiz Excel template (e2e)

The binary `quiz-questions-template.xlsx` fixture is not checked in. Download it from the admin UI (**Download template** on a module or course Quiz section) or `GET /api/admin/courses/{courseId}/modules/{moduleId}/quiz/import/template` while signed in as an admin.

## Next steps

- When more courses exist: add a `/courses` catalog and point the tab row at it. Q Bench modules live at `/modules` and `/modules/<slug>/…`.
- Wire Sign in to the Spring Boot auth API (`src/api/client.js`).
- Replace the procedural 3D model with the CAD-based GLB (see comments in `src/shared/components/bench/benchScene.js`).
