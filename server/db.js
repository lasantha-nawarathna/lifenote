import pg from 'pg';
import fs from 'node:fs';

const { Pool } = pg;
const connectionString = process.env.SUPABASE_DATABASE_URL
  || process.env.DATABASE_URL
  || 'postgresql://leafnote:leafnote@127.0.0.1:5433/leafnote';
const allowSelfSignedCertificate = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === 'false';
const databaseCaPath = process.env.DATABASE_SSL_CA_PATH;
const ssl = databaseCaPath
  ? { ca: fs.readFileSync(databaseCaPath, 'utf8'), rejectUnauthorized: true }
  : allowSelfSignedCertificate
    ? { rejectUnauthorized: false }
    : undefined;

export const pool = new Pool({
  connectionString,
  connectionTimeoutMillis: Number(process.env.DATABASE_CONNECTION_TIMEOUT_MS || 10000),
  idleTimeoutMillis: Number(process.env.DATABASE_IDLE_TIMEOUT_MS || 30000),
  max: Number(process.env.DATABASE_POOL_MAX || 10),
  ...(ssl ? { ssl } : {}),
});

export async function initialiseDatabase() {
  await pool.query(`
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
      status VARCHAR(24) NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'In progress', 'Done', 'Archived')),
      remind_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_notes_notebook ON notes(notebook_id);
    CREATE INDEX IF NOT EXISTS idx_notes_reminder ON notes(remind_at);
  `);

  if (process.env.SEED_DEMO_DATA === 'true') {
    const { rows: [{ count }] } = await pool.query('SELECT COUNT(*)::int AS count FROM categories');
    if (count === 0) await seedDatabase();
  }
}

async function seedDatabase() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const categories = await client.query(`
      INSERT INTO categories (name, color) VALUES
        ('Work', '#5B8A72'), ('Personal', '#D78F69'), ('Ideas', '#D4AE45')
      RETURNING id, name
    `);
    const ids = Object.fromEntries(categories.rows.map((row) => [row.name, row.id]));
    const notebooks = await client.query(`
      INSERT INTO notebooks (category_id, name) VALUES
        ($1, 'Studio projects'), ($1, 'Research'), ($2, 'Home & life'), ($3, 'Someday / maybe')
      RETURNING id, name
    `, [ids.Work, ids.Personal, ids.Ideas]);
    const books = Object.fromEntries(notebooks.rows.map((row) => [row.name, row.id]));
    await client.query(`
      INSERT INTO notes (notebook_id, title, content, status, remind_at, created_at) VALUES
        ($1, 'Website launch checklist', '## Final details\n\nReview the new landing page, confirm analytics events, and prepare the release notes.\n\n- [x] Copy review\n- [ ] Mobile QA\n- [ ] Publish changelog', 'In progress', NOW() + INTERVAL '1 day', NOW() - INTERVAL '2 days'),
        ($1, 'Weekly planning · July 22', 'A calm week is a designed week. Three priorities: finish the client review, protect two focus blocks, and make Friday lighter.', 'Draft', NOW() + INTERVAL '3 days', NOW() - INTERVAL '1 day'),
        ($2, 'Thoughts on quiet software', 'The best tools recede when the work begins. Interfaces should feel less like control panels and more like a well-arranged desk.', 'Done', NULL, NOW() - INTERVAL '6 days'),
        ($3, 'Apartment maintenance', 'Call the plumber about the kitchen tap and check the balcony plants before the weekend.', 'In progress', NOW() + INTERVAL '5 days', NOW() - INTERVAL '3 days'),
        ($4, 'Small rituals worth keeping', 'Morning pages, a walk after lunch, and closing the workday by writing tomorrow’s first task.', 'Draft', NOW() + INTERVAL '8 days', NOW() - INTERVAL '8 days')
    `, [books['Studio projects'], books.Research, books['Home & life'], books['Someday / maybe']]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
