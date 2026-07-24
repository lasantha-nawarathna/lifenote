import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { initialiseDatabase, pool } from './db.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '12mb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database: process.env.SUPABASE_DATABASE_URL ? 'supabase' : 'postgresql' });
  } catch (error) {
    res.status(503).json({
      ok: false,
      database: 'unavailable',
      error: process.env.NODE_ENV === 'production' ? 'Database connection failed' : error.message,
    });
  }
});

app.get('/api/workspace', async (_req, res, next) => {
  try {
    const [categories, notebooks, notes] = await Promise.all([
      pool.query('SELECT * FROM categories ORDER BY created_at'),
      pool.query('SELECT * FROM notebooks ORDER BY created_at'),
      pool.query(`SELECT n.*, nb.name AS notebook_name, c.name AS category_name, c.color AS category_color
        FROM notes n LEFT JOIN notebooks nb ON nb.id = n.notebook_id
        LEFT JOIN categories c ON c.id = nb.category_id ORDER BY n.updated_at DESC`),
    ]);
    res.json({ categories: categories.rows, notebooks: notebooks.rows, notes: notes.rows });
  } catch (error) { next(error); }
});

app.post('/api/categories', async (req, res, next) => {
  try {
    const { name, color = '#5B8A72' } = req.body;
    const { rows } = await pool.query('INSERT INTO categories (name, color) VALUES ($1, $2) RETURNING *', [name, color]);
    res.status(201).json(rows[0]);
  } catch (error) { next(error); }
});

app.post('/api/notebooks', async (req, res, next) => {
  try {
    const { name, category_id } = req.body;
    const { rows } = await pool.query('INSERT INTO notebooks (name, category_id) VALUES ($1, $2) RETURNING *', [name, category_id]);
    res.status(201).json(rows[0]);
  } catch (error) { next(error); }
});

app.post('/api/notes', async (req, res, next) => {
  try {
    const { notebook_id, title = 'Untitled note' } = req.body;
    const { rows } = await pool.query('INSERT INTO notes (notebook_id, title) VALUES ($1, $2) RETURNING *', [notebook_id, title]);
    res.status(201).json(rows[0]);
  } catch (error) { next(error); }
});

app.patch('/api/notes/:id', async (req, res, next) => {
  try {
    const allowed = ['title', 'content', 'status', 'remind_at', 'notebook_id'];
    const entries = Object.entries(req.body).filter(([key]) => allowed.includes(key));
    if (!entries.length) return res.status(400).json({ error: 'No valid fields supplied' });
    const set = entries.map(([key], index) => `${key} = $${index + 1}`).join(', ');
    const values = entries.map(([, value]) => value === '' ? null : value);
    const { rows } = await pool.query(`UPDATE notes SET ${set}, updated_at = NOW() WHERE id = $${values.length + 1} RETURNING *`, [...values, req.params.id]);
    res.json(rows[0]);
  } catch (error) { next(error); }
});

app.delete('/api/notes/:id', async (req, res, next) => {
  try {
    await pool.query('DELETE FROM notes WHERE id = $1', [req.params.id]);
    res.status(204).end();
  } catch (error) { next(error); }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: 'Something went wrong' });
});

const port = Number(process.env.PORT || 3001);
initialiseDatabase()
  .then(() => app.listen(port, () => console.log(`Leafnote API running on http://localhost:${port}`)))
  .catch((error) => {
    console.error('Database connection failed. Start PostgreSQL with: docker compose up -d', error.message);
    process.exit(1);
  });
