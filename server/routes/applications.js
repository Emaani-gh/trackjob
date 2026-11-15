const express = require('express');
const db = require('../db');
const { cleanApplication, parseId } = require('../validate');
const { addDays, FIRST_FOLLOW_UP_DAYS, SECOND_FOLLOW_UP_DAYS, AUTO_REMINDERS } = require('../rules');

// Every route here runs after requireAuth, so req.user is the logged-in user.
// Users only ever see and change their own applications (other ids give 404).
const router = express.Router();

// Fill in the follow-up date automatically for "Applied" applications:
// - field left empty -> 2 weeks after applying (or 2 weeks after the 1st follow-up)
// - application date changed and the follow-up was still the automatic one -> move it along
// A date you entered yourself is never overwritten.
function fillFollowUp(data, existing = null) {
  if (data.status !== 'Applied') return data;
  const count = existing ? existing.followUpCount : 0;
  if (count >= AUTO_REMINDERS) return data; // after 2 follow-ups: only dates you set yourself

  const base = count === 0 ? data.dateApplied : existing.lastFollowUp;
  const gap = count === 0 ? FIRST_FOLLOW_UP_DAYS : SECOND_FOLLOW_UP_DAYS;
  if (!base) return data;
  const automatic = addDays(base, gap);

  if (!data.followUp) {
    data.followUp = automatic;
  } else if (
    existing && count === 0 &&
    existing.dateApplied && data.dateApplied !== existing.dateApplied &&   // date applied was changed
    data.followUp === existing.followUp &&                                 // follow-up not touched in this edit
    existing.followUp === addDays(existing.dateApplied, FIRST_FOLLOW_UP_DAYS) // and it was the automatic date
  ) {
    data.followUp = automatic;
  }
  return data;
}

// GET /api/applications - list all (closes overdue ones first)
router.get('/', (req, res) => {
  db.autoCloseOverdue();
  res.json(db.list(req.user.id));
});

// POST /api/applications - create one
router.post('/', (req, res) => {
  const data = fillFollowUp(cleanApplication(req.body));
  res.status(201).json(db.create(data, req.user.id));
});

// PUT /api/applications/:id - update one
router.put('/:id', (req, res) => {
  const id = parseId(req.params.id);
  const existing = db.get(id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Application not found' });
  const updated = db.update(id, fillFollowUp(cleanApplication(req.body), existing), req.user.id);
  res.json(updated);
});

// POST /api/applications/:id/follow-up - "I sent a follow-up"
router.post('/:id/follow-up', (req, res) => {
  const updated = db.recordFollowUp(parseId(req.params.id), req.user.id);
  if (!updated) return res.status(404).json({ error: 'Application not found' });
  res.json(updated);
});

// POST /api/applications/:id/archive - "Delete": move to the archive (can be restored)
router.post('/:id/archive', (req, res) => {
  const archived = db.archive(parseId(req.params.id), req.user.id);
  if (!archived) return res.status(404).json({ error: 'Application not found' });
  res.json(archived);
});

// POST /api/applications/:id/restore - bring back from the archive
router.post('/:id/restore', (req, res) => {
  const restored = db.restore(parseId(req.params.id), req.user.id);
  if (!restored) return res.status(404).json({ error: 'Application not found' });
  res.json(restored);
});

// DELETE /api/applications/:id - delete permanently (only allowed from the archive)
router.delete('/:id', (req, res) => {
  const id = parseId(req.params.id);
  const existing = db.get(id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Application not found' });
  if (!existing.archivedAt) {
    return res.status(400).json({ error: 'Move the application to the archive before deleting it permanently' });
  }
  db.remove(id, req.user.id);
  res.status(204).end();
});

module.exports = router;
