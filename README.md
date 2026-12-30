# StudentOS

AI-powered college knowledge and action assistant. Final-year B.Tech project.

**Current stage: Phase 1A, project foundation.** A landing page, a status page and a health-check API.
No accounts, database, uploads, OCR, search, AI, deadlines or extension yet.

## Order of work
Blueprint V2.2 schedules the WhatsApp capture proof of concept (milestone 2A) before the web foundation.
The team chose to build the website with manual uploads first and add the extension later.
Attachment capture therefore remains **unverified** until that proof is run.

## Requirements
Node.js 20.9 or later (you have v24), npm, Python 3.12, Git. Commands below are for Windows PowerShell.

## First-time setup

### Backend (terminal 1)
```powershell
cd D:\STUDENT_OS_FINAL\backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
Copy-Item .env.example .env
```

### Frontend (terminal 2)
```powershell
cd D:\STUDENT_OS_FINAL\frontend
npm.cmd install
Copy-Item .env.example .env.local
```
`npm.cmd` avoids PowerShell's "running scripts is disabled" error. Run the `Copy-Item` lines only once,
so they do not overwrite values you have edited.

## Run
Terminal 1, in `backend`:
```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
Terminal 2, in `frontend`:
```powershell
npm.cmd run dev
```

| Address | Expected |
|---|---|
| http://localhost:3000 | Landing page |
| http://localhost:3000/status | "API is online" |
| http://127.0.0.1:8000/health | `{"status":"ok","service":"studentos-api"}` |
| http://127.0.0.1:8000/docs | API documentation (not served in production) |

## Verify
In `backend`:
```powershell
.\.venv\Scripts\python.exe -m pytest
```
In `frontend`:
```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```
Then stop the backend, press **Check again** on the status page (it should say unreachable),
start it again and press the button once more.

## Git
The first `npm install` creates `frontend/package-lock.json`. Commit it.
Never commit `.env` or `.env.local`.
```powershell
cd D:\STUDENT_OS_FINAL
git init          # skip if this folder is already a repository
git add .
git status        # check that no .env file is listed
git commit -m "Phase 1A: project foundation"
```

## Layout
```text
frontend/src/app/          pages and root layout
frontend/src/components/   layout/ (header, footer, navigation) and ui/ (shadcn-style)
frontend/src/lib/          configuration and helpers
backend/app/api/           routes
backend/app/core/          settings
backend/tests/             API tests
```

## shadcn/ui
`components.json`, the theme tokens and `cn()` are in place; `button` and `card` were written by hand
in the shadcn pattern. To add more later: `npx.cmd shadcn@latest add <name>`. Review any change it
proposes to existing files before accepting.
