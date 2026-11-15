const STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Accepted', 'Rejected', 'No response'];

// Maximum length per field
const FIELDS = {
  company: 200, position: 200, location: 200, status: 20,
  dateApplied: 10, followUp: 10, source: 200, link: 1000,
  contact: 300, salary: 100, notes: 5000,
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

// Check and clean the data sent by the browser before it goes into the database
function cleanApplication(input) {
  if (!input || typeof input !== 'object') throw badRequest('Invalid data');

  const out = {};
  for (const [field, max] of Object.entries(FIELDS)) {
    const value = input[field] == null ? '' : String(input[field]).trim();
    if (value.length > max) throw badRequest(`${field} is too long (max ${max} characters)`);
    out[field] = value || null; // empty -> NULL in the database
  }

  if (!out.company) throw badRequest('Company is required');
  if (!out.position) throw badRequest('Position is required');
  if (!STATUSES.includes(out.status)) out.status = 'Applied';
  for (const d of ['dateApplied', 'followUp']) {
    if (out[d] && !DATE_RE.test(out[d])) throw badRequest(`${d} must be a date (YYYY-MM-DD)`);
  }
  // Only allow http(s) links - blocks "javascript:" links
  if (out.link && !/^https?:\/\//i.test(out.link)) out.link = 'https://' + out.link;

  return out;
}

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw badRequest('Invalid id');
  return id;
}

module.exports = { STATUSES, cleanApplication, parseId };
