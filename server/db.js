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

// Migrations: add columns that were introduced later (safe to run every start)
const existingColumns = db.prepare('PRAGMA table_info(applications)').all().map((c) => c.name);
function addColumn(name, definition) {
  if (!existingColumns.includes(name)) db.exec(`ALTER TABLE applications ADD COLUMN ${name} ${definition}`);
}
addColumn('follow_up_count', 'INTEGER NOT NULL DEFAULT 0'); // how many follow-ups you sent
addColumn('last_follow_up', 'TEXT');                         // date of the last follow-up
addColumn('auto_closed_at', 'TEXT');                         // date it was set to "No response" automatically
addColumn('archived_at', 'TEXT');                            // date it was moved to the archive (NULL = active)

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
  setArchived: db.prepare(`UPDATE applications SET archived_at = :archivedAt, updated_at = datetime('now') WHERE id = :id`),
  recordFollowUp: db.prepare(`
    UPDATE applications SET
      follow_up_count = :count, last_follow_up = :date, follow_up = :nextFollowUp,
      notes = :notes, updated_at = datetime('now')
    WHERE id = :id
  `),
  autoCloseCandidates: db.prepare(`
    SELECT id, notes FROM applications
    WHERE status = 'Applied'
      AND follow_up_count >= :maxFollowUps
      AND auto_closed_at IS NULL
      AND archived_at IS NULL
      AND last_follow_up IS NOT NULL
      AND last_follow_up <= :cutoff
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

  // Move to the archive (soft delete) / bring back from the archive
  archive(id) {
    return stmt.setArchived.run({ id, archivedAt: rules.today() }).changes ? this.get(id) : null;
  },
  restore(id) {
    return stmt.setArchived.run({ id, archivedAt: null }).changes ? this.get(id) : null;
  },

  // "Mark follow-up as done": count it, note it, schedule the next reminder
  recordFollowUp(id) {
    const app = this.get(id);
    if (!app) return null;
    if (app.archivedAt) throw badRequest('Restore the application from the archive first');
    if (app.status !== 'Applied') throw badRequest('Follow-ups are only tracked for applications with status "Applied"');
    if (app.followUpCount >= rules.MAX_FOLLOW_UPS) throw badRequest('Both follow-ups are already done');

    const date = rules.today();
    const count = app.followUpCount + 1;
    const isLast = count >= rules.MAX_FOLLOW_UPS;
    const nextFollowUp = isLast ? null : rules.addDays(date, rules.SECOND_FOLLOW_UP_DAYS);
    const line = isLast
      ? `${rules.formatDate(date)} – Follow-up #${count} sent, no reply yet. Waiting ${rules.NO_RESPONSE_AFTER_DAYS / 7} weeks for a reply.`
      : `${rules.formatDate(date)} – Follow-up #${count} sent, no reply yet.`;

    stmt.recordFollowUp.run({ id, count, date, nextFollowUp, notes: rules.appendNote(app.notes, line) });
    return this.get(id);
  },

  // Set "No response" for applications with 2 follow-ups and no reply 4 weeks after the 2nd one.
  // Returns how many were changed.
  autoCloseOverdue() {
    const date = rules.today();
    const cutoff = rules.addDays(date, -rules.NO_RESPONSE_AFTER_DAYS);
    const rows = stmt.autoCloseCandidates.all({ maxFollowUps: rules.MAX_FOLLOW_UPS, cutoff });
    const line = `${rules.formatDate(date)} – Automatically set to "No response" (no reply ${rules.NO_RESPONSE_AFTER_DAYS / 7} weeks after the 2nd follow-up).`;
    for (const row of rows) {
      stmt.autoClose.run({ id: row.id, date, notes: rules.appendNote(row.notes, line) });
    }
    return rows.length;
  },
};
