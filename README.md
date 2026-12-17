# Relay

[Open the live workspace](https://relay-dun-one.vercel.app) · [Download the demo video (MP4, 4:15, 270 MB)](https://github.com/aarahman04/relay/releases/download/demo/relay-demo.mp4)

Relay helps a team track requests from a private draft to a recorded decision. A creator submits a request, a reviewer approves it or explains why it was rejected, and both can see the history.

## Try the live demo

1. Choose **Open both side by side** on the sign-in page to work as Alex Morgan (Creator) and Jamie Lee (Reviewer).
2. As Alex, open **New request**, choose **Fill example** and select **Submit for review**. To try a private draft first, choose **Save draft** and submit it later.
3. As Jamie, open the request under **Pending approvals**. Approve it or reject it with a reason. Return to Alex’s view to see the decision and feedback.

The demo accounts are shared. Use sample data only. **Fill example** and **Tab** in an untouched title field insert a fixed example. The recording demonstrates **Create from notes** with a local AI model. The hosted demo has no model connected.

## Local setup

Install Node.js 24 and npm, then run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). A fresh checkout opens as Alex with sample data. The embedded PostgreSQL database (PGlite) persists in `.data`. No credentials or database service are required. Run only one server per data directory.

For a local sign-in screen, set distinct `CREATOR_PASSWORD` and `REVIEWER_PASSWORD` values in `.env.local` and restart the server. The hosted sign-in page uses Supabase and the public demo setting described below.

## Create from notes with local AI

1. Install [Ollama](https://ollama.com/download) on the machine running Relay. If the service is stopped, start `ollama serve` in a separate terminal.
2. Run `ollama pull qwen3:1.7b`. Add `RELAY_OLLAMA_MODEL=qwen3:1.7b` to `.env.local` in the repository root and restart `npm run dev`.
3. As Alex, open **New request → Create from notes**. Paste the example below and select **Generate preview with AI**.

> Urgent, need 2 monitors for a new hire, USD 400 total, deliver by 2026-12-28.

Review the suggested title, description, category, priority, amount and date. Apply the suggestion, edit any fields and save or submit when ready. Use an explicit `YYYY-MM-DD` date to avoid ambiguity.

The server asks Ollama for structured JSON and validates it with Zod. The model cannot submit a request or change its status. If extraction fails, the creator can continue manually. Running inference locally avoids a paid API and keeps the notes on the machine running the model. Saved requests use the configured database.

## Workflow assumptions

| State | Creator who owns the request | Reviewer |
| --- | --- | --- |
| Draft | Edit, attach a file, submit or cancel | No access |
| Submitted | Comment or cancel before a final decision | Approve, reject with a reason or comment |
| Approved, Rejected or Cancelled | Read the history or duplicate as a new request | Read previously submitted requests |

- A title and description are required. The owner can edit request fields only while the request is a draft.
- Cancellation is allowed before a final decision. A draft cancelled before submission stays private.
- Approval, rejection and cancellation are final. A rejection requires feedback so the creator can address it in a new request.
- One approval is sufficient by default. With `APPROVAL_STAGES=2`, two distinct reviewers must approve. The first endorsement leaves the request submitted.

## Design decisions

- **Server-side permissions.** Next.js App Router handlers check identity, ownership and workflow rules. PostgreSQL row policies restrict each transaction to the acting profile. Hiding buttons in the UI is only a convenience.
- **Consistent validation.** The browser and server share TypeScript and Zod rules in [lib/workflow.ts](lib/workflow.ts). The server validates every write, including fields suggested by AI.
- **Concurrent reviews.** [Request writes](lib/requests.ts) lock the row and check its version. If two reviewers act on the same version, the second sees a conflict. Recording the decision and history in one transaction keeps them consistent. An idempotency key prevents duplicate drafts on retry.
- **Local and hosted storage.** PGlite lets reviewers run the workflow offline after installation. Supabase provides hosted PostgreSQL and authentication. Both use the same workflow queries and row policies.
- **Responsive views.** The side-by-side demo switches to tabs on narrow screens. Search and filters live in the URL so a filtered view can be reopened.

## Hosted setup with Supabase

1. Create a dedicated Supabase project. Copy the relevant settings from [.env.example](.env.example) into `.env.local` and configure the same variables on the host. Set `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_ANON_KEY`. Keep database credentials server-side.
2. After `npm ci`, run `node --env-file=.env.local scripts/migrate.mjs`. This applies all SQL files in [migrations](migrations) in order. Use a connection allowed to create the restricted database role and grant membership.
3. Create email/password users in Supabase Auth. Insert a matching row in `relay_profiles` for each user, using the Auth UUID as `id`, a display `name` and the role `Creator` or `Reviewer`. Registration alone grants no workspace access.
4. For a dedicated public sandbox, seed the sample profiles and requests with `node --import tsx --env-file=.env.local scripts/seed.mts` and set `PUBLIC_DEMO=true`. This enables passwordless demo access, including reviewer decisions on submitted requests. Keep this setting off for private workspaces.
5. Run `npm run build` and `npm start` on a Node host or deploy to Vercel with the server variables configured. Check [the health endpoint](https://relay-dun-one.vercel.app/api/health) on the deployed host.

## Verification

```sh
npm run typecheck
npm test
npm run build
```

The automated tests cover workflow transitions, permissions, database behavior, validation and AI extraction with a mocked provider. Use the local Ollama steps above to check real inference.

The [CI workflow](.github/workflows/checks.yml) also runs [API](tests/api.mjs) and [browser](tests/browser.py) checks against disposable databases. These checks write data. Keep them separate from the shared demo.
