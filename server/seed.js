// Adds sample applications for testing.
//   npm run seed           -> only if the database is empty
//   npm run seed -- --force -> add them anyway
const db = require('./db');
const { cleanApplication } = require('./validate');

// Date N days ago (or in the future if negative) as YYYY-MM-DD
function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

const samples = [
  {
    company: 'Rheinland Cloud GmbH', position: 'Junior Cloud Engineer (Azure)', location: 'Köln',
    status: 'Interview', dateApplied: daysAgo(12), followUp: daysAgo(-3), source: 'LinkedIn',
    link: 'https://example.com/jobs/cloud-engineer', contact: 'Anna Becker, HR',
    salary: '48.000 €', notes: 'Second interview scheduled, technical round on Azure networking.',
  },
  {
    company: 'Datenwerk Leverkusen', position: 'IT Support Specialist', location: 'Leverkusen',
    status: 'Applied', dateApplied: daysAgo(18), followUp: daysAgo(2), source: 'StepStone',
    link: 'https://example.com/jobs/it-support', salary: '40.000 €',
    notes: 'No reply yet – follow up by phone.',
  },
  {
    company: 'NordStack Systems', position: 'System Administrator (Windows Server)', location: 'Düsseldorf',
    status: 'Rejected', dateApplied: daysAgo(30), source: 'Indeed',
    notes: 'Rejected – they wanted 3+ years of experience. Ask for feedback.',
  },
  {
    company: 'Brückner IT Services', position: 'Fachinformatiker Ausbildung (Systemintegration)', location: 'Köln',
    status: 'Wishlist', source: 'Arbeitsagentur',
    link: 'https://example.com/jobs/ausbildung-fisi',
    notes: 'Deadline end of month. Need CV in German and Anschreiben.',
  },
  {
    company: 'Helix Digital AG', position: 'Cloud Support Associate', location: 'Remote',
    status: 'No response', dateApplied: daysAgo(45), source: 'Company website',
    contact: 'jobs@example.com', notes: 'Applied via website form.',
  },
];

// Sample data goes to the first account (or: npm run seed -- --user <username>)
const { raw } = db;
const userArg = process.argv.indexOf('--user');
const user = userArg > -1
  ? raw.prepare('SELECT id, username FROM users WHERE username = ?').get(String(process.argv[userArg + 1]).toLowerCase())
  : raw.prepare('SELECT id, username FROM users ORDER BY id LIMIT 1').get();
if (!user) {
  console.log('No account found. Create one first:  npm run create-user -- <username>');
  process.exit(1);
}

const force = process.argv.includes('--force');
if (db.list(user.id).length > 0 && !force) {
  console.log('Database already has applications – nothing added. Use "npm run seed -- --force" to add anyway.');
  process.exit(0);
}

for (const sample of samples) {
  const created = db.create(cleanApplication(sample), user.id);
  console.log(`Added #${created.id}: ${created.company} – ${created.position}`);
}
console.log(`Done: ${samples.length} sample applications added for "${user.username}".`);
