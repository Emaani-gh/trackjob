// Pipeline order - also used for sorting by status
export const STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Accepted', 'Rejected', 'No response'];

// Statuses where you are still waiting - used to highlight overdue follow-ups
export const ACTIVE_STATUSES = ['Applied', 'Interview'];

// Table columns. sortable: false = clicking the header does nothing
export const COLUMNS = [
  { key: 'company', label: 'Company' },
  { key: 'position', label: 'Position' },
  { key: 'location', label: 'Location' },
  { key: 'status', label: 'Status' },
  { key: 'dateApplied', label: 'Applied' },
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
