export const schema = `CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY, version TEXT NOT NULL, title TEXT NOT NULL,
  updated INTEGER NOT NULL, note TEXT NOT NULL
)`;

// Each mutation is a single statement, including the version check.
export function privatePosts(sql, method, id, body) {
  if (method === 'LIST') {
    const rows = sql.exec(`SELECT id, title, updated, json_extract(note, '$.tags') AS tags,
      json_extract(note, '$.period') AS period, json_extract(note, '$.selected') AS selected FROM posts
      WHERE json_extract(note, '$.section') = ? ORDER BY updated DESC`, id).toArray();
    return rows.map(row => ({ ...row, selected: row.selected === 1, tags: JSON.parse(row.tags) }));
  }
  if (method === 'GET') {
    if (!id) return sql.exec(`SELECT id, title, updated, json_extract(note, '$.section') AS section
      FROM posts ORDER BY updated DESC`).toArray();
    const [row] = sql.exec('SELECT version, note FROM posts WHERE id = ?', id).toArray();
    return row ? { id, version: row.version, note: JSON.parse(row.note) } : null;
  }
  if (method === 'DELETE') {
    return sql.exec('DELETE FROM posts WHERE id = ? AND version = ? RETURNING id',
      id, body.version).toArray()[0] || null;
  }
  const version = crypto.randomUUID();
  const note = JSON.stringify(body.note);
  if (method === 'POST') {
    id = crypto.randomUUID();
    sql.exec('INSERT INTO posts (id, version, title, updated, note) VALUES (?, ?, ?, ?, ?)',
      id, version, body.note.title, Date.now(), note);
  } else {
    const rows = sql.exec('UPDATE posts SET version = ?, title = ?, updated = ?, note = ? WHERE id = ? AND version = ? RETURNING id',
      version, body.note.title, Date.now(), note, id, body.version).toArray();
    if (!rows.length) return null;
  }
  return { id, version };
}
