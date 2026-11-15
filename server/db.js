const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite'); // built into Node.js 22+

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'trackjob.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');

// Create the table the first time the app starts
db.exec(`
  CREATE TABLE IF NOT EXISTS applications (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    company      TEXT NOT NULL,
    position     TEXT NOT NULL,
    location     TEXT,
    status       TEXT NOT NULL DEFAULT 'Applied',
    date_applied TEXT,
    follow_up    TEXT,
    source       TEXT,
    link         TEXT,
    contact      TEXT,
    salary       TEXT,
    notes        TEXT,
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

// Database uses snake_case, the API uses camelCase
const COLUMNS = `
  id, company, position, location, status,
  date_applied AS dateApplied, follow_up AS followUp,
  source, link, contact, salary, notes,
  created_at AS createdAt, updated_at AS updatedAt
`;

const stmt = {
  list: db.prepare(`SELECT ${COLUMNS} FROM applications ORDER BY id DESC`),
  get: db.prepare(`SELECT ${COLUMNS} FROM applications WHERE id = :id`),
  insert: db.prepare(`
    INSERT INTO applications
      (company, position, location, status, date_applied, follow_up, source, link, contact, salary, notes)
    VALUES
      (:company, :position, :location, :status, :dateApplied, :followUp, :source, :link, :contact, :salary, :notes)
  `),
  update: db.prepare(`
    UPDATE applications SET
      company = :company, position = :position, location = :location, status = :status,
      date_applied = :dateApplied, follow_up = :followUp, source = :source, link = :link,
      contact = :contact, salary = :salary, notes = :notes, updated_at = datetime('now')
    WHERE id = :id
  `),
  remove: db.prepare('DELETE FROM applications WHERE id = :id'),
};

const toPlain = (row) => (row ? { ...row } : null);

module.exports = {
  list: () => stmt.list.all().map(toPlain),
  get: (id) => toPlain(stmt.get.get({ id })),
  create(data) {
    const { lastInsertRowid } = stmt.insert.run(data);
    return this.get(Number(lastInsertRowid));
  },
  update(id, data) {
    const { changes } = stmt.update.run({ ...data, id });
    return changes ? this.get(id) : null;
  },
  remove: (id) => stmt.remove.run({ id }).changes > 0,
};
