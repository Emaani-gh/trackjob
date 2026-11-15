import { STATUSES, ACTIVE_STATUSES, RULES } from './constants';

// Today's date as YYYY-MM-DD (local time)
export function today() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// Number of days since a YYYY-MM-DD date, or null
export function daysSince(date) {
  if (!date) return null;
  return Math.round((new Date(today()) - new Date(date)) / 86_400_000);
}

// 2026-11-15 -> 15.11.2026
export function formatDate(date) {
  if (!date) return '';
  const [y, m, d] = date.split('-');
  return `${d}.${m}.${y}`;
}

// Search + status filter
export function filterApps(apps, search, status) {
  const q = search.trim().toLowerCase();
  return apps.filter((a) => {
    if (status && a.status !== status) return false;
    if (!q) return true;
    return ['company', 'position', 'location', 'source', 'contact', 'salary', 'notes'].some((k) =>
      (a[k] || '').toLowerCase().includes(q)
    );
  });
}

function sortValue(app, key) {
  if (key === 'days') return daysSince(app.dateApplied);
  if (key === 'status') return STATUSES.indexOf(app.status);
  return app[key] ? String(app[key]).toLowerCase() : null;
}

// Sort by any column. Empty values always go to the bottom.
export function sortApps(apps, { key, dir }) {
  const factor = dir === 'asc' ? 1 : -1;
  return [...apps].sort((a, b) => {
    const va = sortValue(a, key);
    const vb = sortValue(b, key);
    if (va === null && vb === null) return 0;
    if (va === null) return 1;
    if (vb === null) return -1;
    if (typeof va === 'number') return (va - vb) * factor;
    return va.localeCompare(vb, 'de') * factor;
  });
}

// Download as CSV. Semicolons + BOM so German Excel opens it correctly.
export function exportCsv(apps) {
  const cols = ['company', 'position', 'location', 'status', 'dateApplied', 'followUp',
    'source', 'salary', 'contact', 'link', 'notes'];
  const quote = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [cols.join(';'), ...apps.map((a) => cols.map((c) => quote(a[c])).join(';'))];
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `job-applications-${today()}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

// "2026-11-15" + 7 days -> "2026-11-22"
export function addDays(date, days) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// Days from today until a date (negative = in the past)
export function daysUntil(date) {
  return -daysSince(date);
}

// Follow-up is due (date reached) and the application is still open
export function isOverdue(app) {
  return Boolean(!app.archivedAt && app.followUp && app.followUp <= today() && ACTIVE_STATUSES.includes(app.status));
}

// Can you still record a follow-up for this application?
export function canFollowUp(app) {
  return !app.archivedAt && app.status === 'Applied'; // no limit on the number of follow-ups
}

// Date when the app will set "No response" automatically (or null)
export function autoCloseDate(app) {
  if (app.archivedAt || app.status !== 'Applied' || (app.followUpCount || 0) < RULES.autoReminders || !app.lastFollowUp) return null;
  // 4 weeks after the latest follow-up, or after a later follow-up date you set yourself
  const start = app.followUp && app.followUp > app.lastFollowUp ? app.followUp : app.lastFollowUp;
  return addDays(start, RULES.noResponseAfterDays);
}
