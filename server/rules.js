// Follow-up rules - change the numbers here to adjust the timing.
const RULES = {
  FIRST_FOLLOW_UP_DAYS: 14,   // 1st reminder: 2 weeks after applying
  SECOND_FOLLOW_UP_DAYS: 14,  // 2nd reminder: 2 weeks after you did the 1st follow-up
  AUTO_REMINDERS: 2,          // the app schedules reminders for the 1st and 2nd follow-up;
                              // more follow-ups are possible, with a date you set yourself
  NO_RESPONSE_AFTER_DAYS: 28, // "No response": 4 weeks after the latest follow-up
                              // (or after a later follow-up date you set yourself)
};

// Today's date as YYYY-MM-DD (server's local time)
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// "2026-11-15" + 7 days -> "2026-11-22"
function addDays(date, days) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// 2026-11-15 -> 15.11.2026
function formatDate(date) {
  const [y, m, d] = date.split('-');
  return `${d}.${m}.${y}`;
}

// Add a line at the end of the notes (keeps within the 5000 character limit)
function appendNote(notes, line) {
  const text = notes ? `${notes}\n${line}` : line;
  return text.length > 5000 ? text.slice(-5000) : text;
}

module.exports = { ...RULES, RULES, today, addDays, formatDate, appendNote };
