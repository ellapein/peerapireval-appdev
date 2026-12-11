# PeerApirEval (ADET version – Supabase backend)

**A Peer-to-Peer Evaluation System for IT Capstone Students at SorSU – Bulan Campus**

Capstone members rate their teammates (1–5) on six criteria with two comments, for the Midterm and the Final period.
**Only the adviser can read the results.** A student can read only what he or she wrote.

This is the **Application Development and Emerging Technologies (ADET)** version. It has the same screens as the Frontend
course version, but the backend is **Supabase** (PostgreSQL + Supabase Auth) instead of Firebase.

| | Frontend course version | ADET version (this repo) |
|---|---|---|
| Backend | Firebase (no backend written by us) | **Supabase** – PostgreSQL, Auth, auto API |
| Data rules | Firestore Security Rules | Table constraints + **Row Level Security** in `supabase/schema.sql` |
| Hosting | Vercel | Vercel (app) + Supabase (database) |

## Tech stack
React 19 · TypeScript · Vite · Tailwind CSS 4 · React Router 7 · Recharts · jsPDF · `@supabase/supabase-js` · Vitest

## Set up (about 10 minutes)
1. **Create a Supabase project** at https://supabase.com (free plan is fine).
2. **Create the database:** Dashboard → **SQL Editor** → New query → paste all of `supabase/schema.sql` → **Run**.
3. **Approve the first adviser** (run in the SQL Editor):
   ```sql
   insert into public.adviser_invites (email) values ('your.adviser@sorsu.edu.ph');
   ```
4. **Authentication → Providers:** keep **Email** on. For the demo you may turn **off** "Confirm email"
   (Authentication → Sign In / Providers → Email), otherwise new users must click a link in their inbox first.
5. **Google sign-in (optional):** Authentication → Providers → Google → add your Google OAuth client ID and secret.
6. **Authentication → URL Configuration:** set **Site URL** to your Vercel link
   (for example `https://peerapirevaluationsystem.vercel.app`) and add `http://localhost:3000/**` and your Vercel link
   under **Redirect URLs**.
7. **Connect the app:** copy `.env.example` to `.env` and fill in the two values from
   **Project Settings → API**:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```
   Use the **anon public** key only. Never put the `service_role` key in this app, and never commit `.env`.
8. Install and run:
   ```
   npm install
   npm run dev
   ```
   Open http://localhost:3000

## Deploy on Vercel
Import the GitHub repo → add the two `VITE_SUPABASE_*` variables under Environment Variables → Deploy.
`vercel.json` already rewrites all routes to `index.html`. Redeploy after changing a variable.

## How privacy works (the important part)
The rule is enforced **in the database**, not only in the screens. In `supabase/schema.sql`:
```sql
create policy evaluations_select on public.evaluations for select to authenticated
  using (evaluator_id = auth.uid() or public.owns_team(team_id));
```
Nobody else can read an evaluation: not the teammate who was rated, not other teams, not another adviser, not a guest.
More protections: one evaluation per evaluator + teammate + period (primary key), ratings 1–5 and comments 20–500
characters (CHECK constraints), no self-evaluation, advisers must be pre-approved, and the audit log accepts inserts only.

## Scripts
| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests (Vitest) |
| `npm run build` | Type check + production build |

Database rule tests (optional, runs the schema in a local PostgreSQL engine with a stand-in for Supabase Auth):
`npm i --no-save @electric-sql/pglite` then `node supabase/tests/rls-test.js`.

## Features
Sign up / sign in (email or Google) · team code join · student dashboard with progress and deadline countdown ·
six-criteria evaluation form · My Evaluations (edit / delete) · My Team and Profile · adviser results with charts,
CSV and PDF export · grade integration · team management · adviser approval · audit log · guide page.

## ADET checklist
| Requirement | Where |
|---|---|
| Deployed application with a database | Vercel + Supabase |
| Database design (tables, keys, constraints) | `supabase/schema.sql` |
| Save, show, update, delete records | `src/services/*` |
| Emerging technology (Final) | [[to be confirmed with the instructor]] |
