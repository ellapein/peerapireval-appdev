# Supabase database for PeerApirEval

`schema.sql` creates everything: tables, constraints, helper functions, triggers, Row Level Security policies,
column-level privileges and the realtime publication.

Run it **once** in a new project: Dashboard → SQL Editor → New query → paste → Run.
To start over, create a fresh project (the file does not drop existing tables).

Then add the first adviser email:
```sql
insert into public.adviser_invites (email) values ('adviser@sorsu.edu.ph');
```

## Test the rules locally (optional)
```
npm i --no-save @electric-sql/pglite
node supabase/tests/rls-test.js
```
Expected: `61 passed, 0 failed`. The test uses a local PostgreSQL engine with a stand-in for Supabase Auth.
It is not a replacement for trying the app on your real project.
