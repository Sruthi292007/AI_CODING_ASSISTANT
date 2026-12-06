/*
# Create snippets table for AI Coding Assistant

1. New Tables
- `snippets`
- `id` (uuid, primary key, default generated)
- `title` (text, not null) — user-given name for the saved code snippet
- `language` (text, not null) — programming language: python, java, c, cpp, javascript
- `code` (text, not null) — the source code content
- `created_at` (timestamp, default now)
- `updated_at` (timestamp, default now)

2. Security
- Enable RLS on `snippets`.
- Grant SELECT, INSERT, UPDATE, DELETE to `anon` + `authenticated` because this is a
  single-tenant app with no sign-in; snippets are intentionally shared/public.
- Four separate policies (select/insert/update/delete) scoped to anon + authenticated.

3. Notes
- No user_id column: the app has no authentication and every visitor shares the
  snippet library intentionally.
*/

CREATE TABLE IF NOT EXISTS snippets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  language text NOT NULL,
  code text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE snippets ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON snippets TO anon, authenticated;

DROP POLICY IF EXISTS "snippets_select" ON snippets;
CREATE POLICY "snippets_select" ON snippets
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "snippets_insert" ON snippets;
CREATE POLICY "snippets_insert" ON snippets
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "snippets_update" ON snippets;
CREATE POLICY "snippets_update" ON snippets
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "snippets_delete" ON snippets;
CREATE POLICY "snippets_delete" ON snippets
FOR DELETE TO anon, authenticated USING (true);