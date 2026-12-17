# Relay

A request workspace built with Next.js App Router, strict TypeScript, Zod and PostgreSQL. The local demo runs without database infrastructure.

![Creator workspace](docs/overview.png)

## Run locally

Use Node 24 or newer and npm. From the repository root, on Windows, macOS or Linux:

    npm ci
    npm run dev

Open http://localhost:3000. No database or accounts to set up. The demo opens as Alex (Creator). A **demo tips** strip at the top points to the extras: **Side-by-side view** puts Alex on the left and a reviewer on the right, each acting as their own account. A change in one pane appears in the other at once, so you never need to switch roles. The **Reviewer** picker at the top swaps between Jamie and Sam, which you need for the two-approval mode (APPROVAL_STAGES=2). On narrow screens the panes become tabs. **Test the rules** (tips strip or side-by-side top bar) sends nine forbidden actions straight to the API (a reviewer creating a request, a creator approving, approving twice, a blank title, a rejection with no reason and more) and shows the server's 403, 404, 409 or 422 answer for each. The screens hide those actions, so this is where you can watch the backend enforce them. **Single view** returns to one account with **Switch role**; **Side by side** in the header, or the tips strip, goes back. The browser remembers your choice. For a compiled local demo use npm run build followed by npm run demo. Use one process at a time for each embedded PGlite directory. The default is .data. Set SEED=false before first startup for an empty workspace. Do not expose demo mode publicly.

### Try the assignment workflow

1. As **Alex Morgan (Creator)** select **New request** and enter a title and description. **Submit for review** creates the private draft and sends it for review in one transaction. **Save draft** keeps it private so you can edit or attach a file.
2. To send a saved draft, choose **Submit** in its row, then confirm. A creator can cancel a draft or a request awaiting approval before a decision.
3. In the reviewer pane, the request is already in **Pending approvals**. Choose a title to read the details or use **Approve** or **Reject** to start a decision. Enter a reason for a rejection and confirm. The request moves to **Decision history**.
4. In Alex’s pane, the request shows the decision and the reviewer’s feedback. Use separate requests to demonstrate approval, rejection and cancellation. Every pane still goes through the same server-side permission checks: the reviewer pane has no **New request**, and the creator pane has no **Approve**.

The tabs count all requests visible to the current user, grouped by current status. The API status Submitted appears as **Awaiting approval** for creators and **Pending** for reviewers. Search and filters narrow results within the selected view. Notifications show activity by others. Open the ellipsis beside Filters to see Insights, save a view or export CSV.

**How it works** opens a guide inside the app. On small screens, open the menu first. The sun and moon controls set the appearance for this browser.

![Reviewer workspace](docs/reviewer.png)

The assignment requires server-side role checks and identifies users by ID and role. It does not prescribe login, registration, or an authentication provider. Demo switching and the side-by-side panes are a test convenience: in demo mode only, each pane names its account in an X-Relay-As header, which the server ignores in every other mode. The protected configuration below disables it. Rejection feedback and the optional second approval extend the basic requirements.

### Workflow

| From | Creator and owner | Reviewer |
| --- | --- | --- |
| Draft | Edit, attach, submit, cancel | No access |
| Submitted | Cancel, comment | Approve, reject with feedback, comment |
| Approved, Rejected, Cancelled | Read, comment, duplicate | Read and comment on previously submitted requests |

Decisions and cancellation are terminal. Drafts cancelled before submission remain private. An optional APPROVAL_STAGES=2 on new requests requires two different reviewers to approve. The first approval records an endorsement while the status remains Submitted. A different reviewer can still reject. Configure two reviewers before enabling this. Default is one.

### Architecture

```mermaid
flowchart TD
  UI[Next.js workspace] --> API[App Router API]
  API --> Session[Opaque HTTP-only sessions]
  Session --> Auth[Supabase Auth or local accounts]
  API --> Validation[Zod and ownership checks]
  Validation --> Workflow[Transition and version checks]
  Workflow --> DB[(PostgreSQL with row security)]
  DB --> Events[Activity and feedback]
  API --> Extract[Optional structured OpenAI extraction]
```

The database migration adds profiles, requests, append-only events, comments, private attachments and expiring sessions. Server transactions switch into the restricted relay_member role and bind the authenticated profile for row policies. Session operations use the trusted server connection. Only server code receives database credentials. Draft creation accepts a UUID Idempotency-Key. The browser reuses it across retries. Writes lock the request, validate its version, and record events atomically. Imported records show an import marker where historical actions are unknown.

Filters and selected IDs use URL parameters. Saved views and theme preferences use local storage. Draft edits recover in the same tab using session storage, including on reload. Explicit sign-out clears that tab’s recovery data. Use trusted browsers. Notifications show the latest twenty incoming events, with read position stored locally. Visible dashboards refresh every 15 seconds and on focus. Deadline reminders appear in the dashboard. The CSV export reflects current filters. One private attachment per draft can be replaced, up to 1 MiB. Files are served as downloads and are not malware scanned.

## Requirements and assumptions

The PRD covers the workflow. The Supabase, structured extraction and dashboard requirements below are not in the PRD; they are this project's own targets.

| Requirement | Where it is met | Checked by |
| --- | --- | --- |
| Create a Draft with required title and description; reject invalid input (US1) | lib/workflow.ts draft schema, lib/requests.ts create | tests/api.mjs (201 Draft, 422 "Description is required.") |
| Only the owning Creator submits a Draft (US2) | transition() in lib/workflow.ts | lib/workflow.test.ts (all 40 role × status × action cases), tests/api.mjs |
| Only a Reviewer approves or rejects, only from Submitted (US3) | transition() | lib/workflow.test.ts, tests/api.mjs (403, 409) |
| Creator cancels before a decision (US4) | transition() | lib/workflow.test.ts, tests/api.mjs (409 on approved) |
| Structured errors and proper status codes | lib/http.ts api() | tests/api.mjs |
| Runs locally with no extra infrastructure | Embedded PGlite in lib/store.ts | npm run dev |
| **Supabase:** sign in with Supabase Auth, store data in Supabase Postgres, row-level security per user | app/api/session/route.ts, migrations/, lib/requests.ts scoped() | lib/db.test.ts (row security); Supabase sign-in needs a real project |
| **Structured LLM extraction:** notes become a typed, schema-checked request; never changes status; human reviews before saving | lib/extract.ts (JSON schema + Zod), components/Editor.tsx | lib/extract.test.ts (mocked provider) |
| **Responsive dashboard:** counts per status, search, filters, insights, works from 320 px to desktop | components/Table.tsx, Panels.tsx, app/style.css | tests/browser.py (overflow at 7 widths) |

Assumptions:

- "Cancel only if not Approved" is read together with "cancel before approval": a Creator can cancel a Draft or a Submitted request. Rejected and Cancelled requests are final too.
- Only the Creator who made a request can submit, edit or cancel it. Reviewers never see Drafts.
- A rejection must include a reason, so the Creator knows what to fix.
- The PRD allows in-memory storage; this project uses an embedded Postgres so the same SQL and row security run locally and on Supabase.
- Login is not part of the PRD. The demo picks an account; Supabase or password mode is used outside the demo.
- Extraction uses OpenAI because its structured-output mode enforces the JSON schema. Without a key the feature is hidden and requests are entered by hand.

## Production setup

1. Provision a dedicated PostgreSQL database and Supabase Auth project. Apply migrations/001_workspace.sql followed by migrations/002_access.sql with psql -v ON_ERROR_STOP=1 or the SQL editor. The migration principal must be able to create a restricted role and grant membership. Use that trusted principal for server connections or provision equivalent permissions. Use a TLS database URL. Hosted databases are never auto-seeded with requests.
2. Create Supabase Auth email/password accounts. Provision their profile IDs explicitly using the corresponding auth UUIDs. Self-registration alone grants no workspace access. Example with psql variables supplied by the administrator:

       INSERT INTO relay_profiles(id,name,role)
       VALUES (:'creator_uuid','Alex Morgan','Creator'),
              (:'reviewer_uuid','Jamie Lee','Reviewer');

3. Set DATABASE_URL, SUPABASE_URL and SUPABASE_ANON_KEY as server environment variables. .env.example lists every setting. The server exchanges credentials with Supabase and uses an opaque local session capped at the provider token lifetime or eight hours. Logout revokes the local session. Password changes at the provider do not instantly revoke independent local sessions. Remove matching relay_sessions rows for immediate administrative revocation.
To fill a hosted database with the sample requests, run `node --import tsx --env-file=<env file> scripts/seed.mts` (or `npm run seed` with the variables set).

Optional, Supabase mode only: set PUBLIC_DEMO=true to add one-click sign-in as the built-in demo profiles (Alex, Jamie) plus the side-by-side view and Test the rules on the sign-in page. Anyone can then act as those demo profiles without signing in: create requests, upload files, and (as Jamie or Sam) see and decide anything submitted, including from real accounts. Nobody can sign in as a real account this way. Use it only for a public demo, and remove PUBLIC_DEMO and redeploy afterwards.

4. Run npm ci, npm run build and npm start on a Node host, or build the included Dockerfile. Require HTTPS. Check GET /api/health. The app will refuse unconfigured production authentication. For isolated testing instead of Supabase, set distinct CREATOR_PASSWORD and REVIEWER_PASSWORD values for Alex and Jamie. The production command does not set DEMO_MODE.
5. Configure provider backups and periodically test restores on a separate database. Back up local .data only with the server stopped. Forward structured error IDs to your logging platform. Set a distributed login limit at the gateway before serving external traffic. In-process limits do not coordinate across replicas.

## AI

Optional OPENAI_API_KEY enables Create from notes. Only paste information authorized for OpenAI. Structured output includes title, description, category, priority, due date, amount, quantity, department, justification and missing-information prompts. Users review suggestions before applying them. AI cannot change request status. Ambiguous deadlines should stay empty. Configure spending controls with the provider. Six extractions per profile per minute are permitted per process.

## HTTP interface

Add ?submit=true to POST or PUT /api/requests to save and submit in the same transaction. Send JSON with the session cookie. Responses include X-Request-Id. Validation errors use error and issues. Malformed bodies return 400, authentication and permission problems 401/403, unavailable records 404, conflicting changes 409, invalid bodies 422 and rate limits 429.

| Endpoint | Purpose |
| --- | --- |
| GET, POST, DELETE /api/session | Read auth mode, sign in, sign out |
| GET /api/requests | Filter by q, status (comma-separated), priority, since, sort, asc, page (zero-based), size (1–50) |
| GET /api/requests?id=1042 | Authorized detail and activity |
| POST /api/requests | Create with title and description, optional typed fields |
| PUT /api/requests | Edit using id, version and draft |
| PATCH /api/requests | Send id, version, action and optional comment |
| GET, POST /api/files | Download by id or upload id, name and base64 content |
| POST /api/extract | Extract structured fields from notes |

## Project layout

| Path | What lives there |
| --- | --- |
| lib/workflow.ts | Statuses, Zod schemas and the transition rules shared by server and browser |
| lib/requests.ts | Request queries and writes, each inside a row-secured transaction |
| lib/http.ts, lib/store.ts | Sessions, auth modes, JSON handling, database connection and demo seed |
| app/api/*/route.ts | Thin HTTP handlers that call lib |
| app/page.tsx | Workspace screen: wires URL filters, data and dialogs together |
| components/views.ts | URL filter defaults, built-in views, status labels, demo accounts |
| components/SplitDemo.tsx | Demo-only side-by-side creator and reviewer panes |
| components/RuleCheck.tsx | Demo-only panel that sends forbidden actions to the API and shows the refusals |
| components/useDashboard.ts | Loads and auto-refreshes the dashboard |
| components/Panels.tsx | Small dialogs: account, notifications, commands, insights, filters, view options |
| components/Table, Details, Editor, Workspace, Login | Request list, request drawer, editor, header and guide, sign-in |

## Verification

Run npm run typecheck for strict types and npm test for workflow, validation-message, database and mocked extraction tests. Run npm run build for strict compilation. The GitHub Actions workflow starts separate in-memory servers for tests/api.mjs and tests/browser.py. Use only disposable databases for these tests. The browser suite requires Python Playwright with Chromium. The workflow lives in .github/workflows/checks.yml.

[Dark dashboard](docs/nightview.png) · [Mobile dashboard](docs/mobile.png) · [Review panel](docs/detail.png)
