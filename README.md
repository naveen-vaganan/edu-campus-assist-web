# CampusAssist — Web (Next.js frontend)

Frontend for **CampusAssist: A Retrieval-Augmented Generation Based Intelligent Helpdesk for Academic Institutions**
(8th Semester BE-CSE, Al-Ameen Engineering College, Erode).

This repo holds the Next.js UI. The NestJS backend lives in
[`edu-campus-assist-api`](https://github.com/naveen-vaganan/edu-campus-assist-api).

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, TypeScript, Tailwind CSS 4), `output: "standalone"` |
| Hosting | GCP Cloud Run (`campus-assist-web`), Always Free tier |
| Backend | NestJS on Cloud Run (`campus-assist-api`), reached through same-origin `/api/*` |
| CI/CD | Azure Pipelines → GCP Artifact Registry → Cloud Run |

## UI (no authentication in v1)

Two tabs in the header:

- **Chat** — student chat window.
  - Collapsible filter bar: Language (All / EN / TA), Programme (ALL / BE-CSE / UG / PG),
    Regulation Year (All / R2023 / R2019), Doc Type (All / regulation / syllabus / circular / fee / timetable / faq).
  - User / assistant bubbles, typing indicator, and English + Tamil starter question chips.
  - Expandable **Sources** under each answer (title, section, page, similarity score) and a subtle
    "Not found in college documents" badge when the backend returns `fallback: true`.
  - Session: a `sessionId` is generated and stored in `localStorage`; history is loaded from
    `GET /api/chat/:sessionId`. **New Chat** calls `DELETE /api/chat/:sessionId` and rotates the ID.
  - Questions are sent as `POST /api/chat` with `{ sessionId, question, filters }`.
- **Admin** — document management.
  - Upload form (`POST /api/admin/documents`, multipart): file (.pdf, .docx, .txt, .md), Title, Doc Type,
    Programme, Regulation Year, Language, optional *Supersedes document*. Shows upload progress and the
    indexed chunk count.
  - Indexed documents table (`GET /api/admin/documents`) with a **Deactivate** action
    (`PATCH /api/admin/documents/:docId/deactivate`) guarded by an inline confirmation.

## API proxy (no CORS)

The browser only ever calls same-origin `/api/*`. Those requests are forwarded to
`${API_BASE_URL}/api/*`.

- `next.config.ts` declares the rewrite
  `/api/:path*` → `${process.env.API_BASE_URL || "http://localhost:8080"}/api/:path*`.
- Next.js resolves rewrites at **build time**, so the runtime proxy is implemented by
  `src/app/api/[...path]/route.ts`, which reads `API_BASE_URL` on every request. The rewrite is
  registered under `fallback` (checked only after dynamic routes), so the route handler always
  serves `/api/*`. This lets you change the
  backend URL on the Cloud Run service without rebuilding the image.

## Local development

Prerequisites: Node.js 20+, the NestJS API running on `http://localhost:8080`.

```bash
npm ci
cp .env.example .env.local
npm run dev        # http://localhost:3000
```

Other scripts:

```bash
npm run typecheck  # tsc --noEmit
npm run lint
npm run build      # production build -> .next/standalone
npm start
```

## Environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `API_BASE_URL` | `http://localhost:8080` | Base URL of the NestJS backend (runtime). |
| `PORT` | `3000` locally, `8080` in Docker | Port the Next.js server listens on. |

## Docker

```bash
docker build -t campus-assist-web .
docker run --rm -p 8080:8080 -e API_BASE_URL=http://host.docker.internal:8080 campus-assist-web
```

Multi-stage build on `node:20-alpine`, runs as a non-root user, serves the standalone server on port 8080.

## Azure Pipelines setup

`azure-pipelines.yml` runs on pushes and PRs to `main`:

1. **Build** — `npm ci`, `npx tsc --noEmit`, `npm run lint`, `npm run build`.
2. **Deploy** (only on `main`) — authenticate to GCP, build the Docker image, push it to Artifact Registry,
   deploy to Cloud Run `campus-assist-web` with `API_BASE_URL`, then delete old images keeping the
   newest 2 so Artifact Registry stays under the 0.5 GB Always Free limit.

Setup steps:

1. In Azure DevOps, create a separate project for CampusAssist and a pipeline pointing at this repo's
   `azure-pipelines.yml`.
2. In GCP, create an Artifact Registry Docker repository (e.g. `campus-assist`) and a service account with
   *Artifact Registry Writer*, *Cloud Run Admin* and *Service Account User*.
3. Add pipeline variables: `GCP_PROJECT_ID`, `GCP_REGION` (e.g. `asia-south1`), `GCP_AR_REPOSITORY`,
   `API_BASE_URL` (the `campus-assist-api` Cloud Run URL), and secret `GCP_SA_KEY` (service-account JSON).

## Project layout

```text
src/
├── app/
│   ├── api/[...path]/route.ts   # runtime /api/* proxy to API_BASE_URL
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── AppShell.tsx             # header + Chat | Admin tab switcher
│   ├── ChatPanel.tsx            # Tab 1
│   ├── Sources.tsx              # expandable citations
│   └── AdminPanel.tsx           # Tab 2
└── lib/
    ├── api.ts                   # API client + response normalizers
    ├── session.ts               # localStorage session id
    └── types.ts
Dockerfile
azure-pipelines.yml
.env.example
```
