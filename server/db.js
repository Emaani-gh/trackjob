const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite'); // built into Node.js 22+
const rules = require('./rules');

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

// Users and login sessions
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    disabled_at   TEXT
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,               -- SHA-256 of the cookie value (the token itself is never stored)
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Migrations: add columns that were introduced later (safe to run every start)
const existingColumns = db.prepare('PRAGMA table_info(applications)').all().map((c) => c.name);
function addColumn(name, definition) {
  if (!existingColumns.includes(name)) db.exec(`ALTER TABLE applications ADD COLUMN ${name} ${definition}`);
}
addColumn('follow_up_count', 'INTEGER NOT NULL DEFAULT 0'); // how many follow-ups you sent
addColumn('last_follow_up', 'TEXT');                         // date of the last follow-up
addColumn('auto_closed_at', 'TEXT');                         // date it was set to "No response" automatically
addColumn('archived_at', 'TEXT');                            // date it was moved to the archive (NULL = active)
addColumn('user_id', 'INTEGER REFERENCES users(id)');        // owner of the application
db.exec('CREATE INDEX IF NOT EXISTS idx_applications_user ON applications(user_id)');

// One-time update for the new schedule: open 2nd reminders that were set with the old
// 1-week gap move to 2 weeks after the 1st follow-up.
db.prepare(`
  UPDATE applications SET follow_up = date(last_follow_up, '+' || :days || ' days')
  WHERE status = 'Applied' AND follow_up_count = 1 AND last_follow_up IS NOT NULL
    AND follow_up = date(last_follow_up, '+7 days')
`).run({ days: rules.SECOND_FOLLOW_UP_DAYS });

// Database uses snake_case, the API uses camelCase
const COLUMNS = `
  id, company, position, location, status,
  date_applied AS dateApplied, follow_up AS followUp,
  source, link, contact, salary, notes,
  follow_up_count AS followUpCount, last_follow_up AS lastFollowUp, auto_closed_at AS autoClosedAt,
  archived_at AS archivedAt,
  created_at AS createdAt, updated_at AS updatedAt
`;

const stmt = {
  list: db.prepare(`SELECT ${COLUMNS} FROM applications WHERE user_id = :userId ORDER BY id DESC`),
  get: db.prepare(`SELECT ${COLUMNS} FROM applications WHERE id = :id AND user_id = :userId`),
  insert: db.prepare(`
    INSERT INTO applications
      (user_id, company, position, location, status, date_applied, follow_up, source, link, contact, salary, notes)
    VALUES
      (:userId, :company, :position, :location, :status, :dateApplied, :followUp, :source, :link, :contact, :salary, :notes)
  `),
  update: db.prepare(`
    UPDATE applications SET
      company = :company, position = :position, location = :location, status = :status,
      date_applied = :dateApplied, follow_up = :followUp, source = :source, link = :link,
      contact = :contact, salary = :salary, notes = :notes, updated_at = datetime('now')
    WHERE id = :id AND user_id = :userId
  `),
  remove: db.prepare('DELETE FROM applications WHERE id = :id AND user_id = :userId'),
  setArchived: db.prepare(`UPDATE applications SET archived_at = :archivedAt, updated_at = datetime('now') WHERE id = :id AND user_id = :userId`),
  recordFollowUp: db.prepare(`
    UPDATE applications SET
      follow_up_count = :count, last_follow_up = :date, follow_up = :nextFollowUp,
      notes = :notes, updated_at = datetime('now')
    WHERE id = :id AND user_id = :userId
  `),
  // Countdown starts at the latest follow-up, or at a later follow-up date you set yourself
  // (e.g. "they'll decide in 6 weeks") - so a manual date pauses the automatic "No response".
  autoCloseCandidates: db.prepare(`
    SELECT id, notes FROM applications
    WHERE status = 'Applied'
      AND follow_up_count >= :autoReminders
      AND auto_closed_at IS NULL
      AND archived_at IS NULL
      AND last_follow_up IS NOT NULL
      AND max(last_follow_up, COALESCE(follow_up, last_follow_up)) <= :cutoff
  `),
  autoClose: db.prepare(`
    UPDATE applications SET
      status = 'No response', follow_up = NULL, auto_closed_at = :date,
      notes = :notes, updated_at = datetime('now')
    WHERE id = :id
  `),
};

const toPlain = (row) => (row ? { ...row } : null);

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

// All functions below only see the applications of one user (userId).
module.exports = {
  raw: db, // the database connection, used by auth.js

  list: (userId) => stmt.list.all({ userId }).map(toPlain),
  get: (id, userId) => toPlain(stmt.get.get({ id, userId })),

  create(data, userId) {
    const { lastInsertRowid } = stmt.insert.run({ ...data, userId });
    return this.get(Number(lastInsertRowid), userId);
  },

  update(id, data, userId) {
    const { changes } = stmt.update.run({ ...data, id, userId });
    return changes ? this.get(id, userId) : null;
  },

  remove: (id, userId) => stmt.remove.run({ id, userId }).changes > 0,

  // Move to the archive (soft delete) / bring back from the archive
  archive(id, userId) {
    return stmt.setArchived.run({ id, userId, archivedAt: rules.today() }).changes ? this.get(id, userId) : null;
  },
  restore(id, userId) {
    return stmt.setArchived.run({ id, userId, archivedAt: null }).changes ? this.get(id, userId) : null;
  },

  // "Mark follow-up as done": count it, note it, schedule the next reminder
  recordFollowUp(id, userId) {
    const app = this.get(id, userId);
    if (!app) return null;
    if (app.archivedAt) throw badRequest('Restore the application from the archive first');
    if (app.status !== 'Applied') throw badRequest('Follow-ups are only tracked for applications with status "Applied"');

    const date = rules.today();
    const count = app.followUpCount + 1;
    // Reminder for the 2nd follow-up is automatic; after that you set a date yourself if needed
    const waiting = count >= rules.AUTO_REMINDERS;
    const nextFollowUp = waiting ? null : rules.addDays(date, rules.SECOND_FOLLOW_UP_DAYS);
    const line = waiting
      ? `${rules.formatDate(date)} – Follow-up #${count} sent, no reply yet. "No response" in ${rules.NO_RESPONSE_AFTER_DAYS / 7} weeks if there is no reply.`
      : `${rules.formatDate(date)} – Follow-up #${count} sent, no reply yet.`;

    stmt.recordFollowUp.run({ id, userId, count, date, nextFollowUp, notes: rules.appendNote(app.notes, line) });
    return this.get(id, userId);
  },

  // Set "No response" for applications with 2+ follow-ups and no reply 4 weeks after the latest one.
  // Returns how many were changed.
  autoCloseOverdue() {
    const date = rules.today();
    const cutoff = rules.addDays(date, -rules.NO_RESPONSE_AFTER_DAYS);
    const rows = stmt.autoCloseCandidates.all({ autoReminders: rules.AUTO_REMINDERS, cutoff });
    const line = `${rules.formatDate(date)} – Automatically set to "No response" (no reply ${rules.NO_RESPONSE_AFTER_DAYS / 7} weeks after the last follow-up).`;
    for (const row of rows) {
      stmt.autoClose.run({ id: row.id, date, notes: rules.appendNote(row.notes, line) });
    }
    return rows.length;
  },
};
