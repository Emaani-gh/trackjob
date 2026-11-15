const express = require('express');
const db = require('../db');
const { cleanApplication, parseId } = require('../validate');

const router = express.Router();

// GET /api/applications - list all
router.get('/', (req, res) => {
  res.json(db.list());
});

// POST /api/applications - create one
router.post('/', (req, res) => {
  const created = db.create(cleanApplication(req.body));
  res.status(201).json(created);
});

// PUT /api/applications/:id - update one
router.put('/:id', (req, res) => {
  const updated = db.update(parseId(req.params.id), cleanApplication(req.body));
  if (!updated) return res.status(404).json({ error: 'Application not found' });
  res.json(updated);
});

// DELETE /api/applications/:id - delete one
router.delete('/:id', (req, res) => {
  if (!db.remove(parseId(req.params.id))) {
    return res.status(404).json({ error: 'Application not found' });
  }
  res.status(204).end();
});

module.exports = router;
