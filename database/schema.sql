-- Leafnote PostgreSQL schema
-- Target database: notedb
-- Safe to run more than once.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(80) NOT NULL,
  color VARCHAR(20) NOT NULL DEFAULT '#5B8A72',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notebooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notebook_id UUID REFERENCES notebooks(id) ON DELETE SET NULL,
  title VARCHAR(240) NOT NULL DEFAULT 'Untitled note',
  content TEXT NOT NULL DEFAULT '',
  status VARCHAR(24) NOT NULL DEFAULT 'Draft',
  remind_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT notes_status_check
    CHECK (status IN ('Draft', 'In progress', 'Done', 'Archived'))
);

CREATE INDEX IF NOT EXISTS idx_notebooks_category
  ON notebooks(category_id);

CREATE INDEX IF NOT EXISTS idx_notes_notebook
  ON notes(notebook_id);

CREATE INDEX IF NOT EXISTS idx_notes_reminder
  ON notes(remind_at);

CREATE INDEX IF NOT EXISTS idx_notes_created_at
  ON notes(created_at);

CREATE INDEX IF NOT EXISTS idx_notes_updated_at
  ON notes(updated_at DESC);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS notes_set_updated_at ON notes;

CREATE TRIGGER notes_set_updated_at
BEFORE UPDATE ON notes
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

COMMIT;
