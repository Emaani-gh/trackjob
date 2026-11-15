// Pipeline order - also used for sorting by status
export const STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Accepted', 'Rejected', 'No response'];

// Statuses where you are still waiting - used to highlight overdue follow-ups
export const ACTIVE_STATUSES = ['Applied', 'Interview'];

// Table columns. sortable: false = clicking the header does nothing.
// mobile: true = column stays visible on phones (the others are hidden)
export const COLUMNS = [
  { key: 'company', label: 'Company', mobile: true },
  { key: 'position', label: 'Position' },
  { key: 'location', label: 'Location' },
  { key: 'status', label: 'Status', mobile: true },
  { key: 'dateApplied', label: 'Applied', mobile: true },
  { key: 'days', label: 'Days' },
  { key: 'followUp', label: 'Follow-up' },
  { key: 'source', label: 'Source' },
  { key: 'notes', label: 'Notes', sortable: false },
];

export const EMPTY_FORM = {
  company: '', position: '', location: '', status: 'Applied',
  dateApplied: '', followUp: '', source: '', link: '',
  contact: '', salary: '', notes: '',
};

// CSS class per status (colours are defined in index.css, e.g. .st-applied)
export const statusClass = (status) => 'st-' + status.toLowerCase().replace(/\s+/g, '-');

// Follow-up rules (same numbers as server/rules.js)
export const RULES = {
  firstFollowUpDays: 14,   // after applying
  secondFollowUpDays: 14,  // after the 1st follow-up
  autoReminders: 2,       // automatic reminders for follow-up 1 and 2 (more are possible)
  noResponseAfterDays: 28, // after the latest follow-up (or a later date you set)
};
