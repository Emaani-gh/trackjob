import { useEffect, useRef, useState } from 'react';
import { STATUSES, EMPTY_FORM, RULES } from '../constants';
import { today } from '../utils';

// Popup form for adding or editing an application.
// "initial" is the application to edit, or null for a new one.
export default function ApplicationForm({ initial, onSave, onCancel }) {
  const isEdit = Boolean(initial?.id);
  const followUpCount = initial?.followUpCount || 0;
  const [form, setForm] = useState(() => {
    if (isEdit) {
      // Database NULLs become empty strings so the inputs work
      const values = {};
      for (const key of Object.keys(EMPTY_FORM)) values[key] = initial[key] ?? '';
      return values;
    }
    return { ...EMPTY_FORM, dateApplied: today() };
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const firstInput = useRef(null);

  // Focus the first field and close on Escape
  useEffect(() => {
    firstInput.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  // One change handler for all inputs, using the input's "name"
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSave(form);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="modal" onSubmit={handleSubmit}>
        <h2>{isEdit ? 'Edit application' : 'Add application'}</h2>

        <div className="grid">
          <label>
            Company *
            <input ref={firstInput} name="company" value={form.company} onChange={update} required maxLength={200} />
          </label>
          <label>
            Position *
            <input name="position" value={form.position} onChange={update} required maxLength={200} />
          </label>
          <label>
            Location
            <input name="location" value={form.location} onChange={update} maxLength={200} placeholder="e.g. Köln / Remote" />
          </label>
          <label>
            Status
            <select name="status" value={form.status} onChange={update}>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label>
            Date applied
            <input type="date" name="dateApplied" value={form.dateApplied} onChange={update} />
          </label>
          <label>
            Follow-up on
            <input type="date" name="followUp" value={form.followUp} onChange={update} />
            {form.status === 'Applied' && followUpCount < RULES.autoReminders && (
              <span className="hint">
                Leave empty to set automatically ({followUpCount === 0 ? `${RULES.firstFollowUpDays} days after applying` : `${RULES.secondFollowUpDays} days after the 1st follow-up`})
              </span>
            )}
            {form.status === 'Applied' && followUpCount >= RULES.autoReminders && (
              <span className="hint">
                Optional: set a date to get a reminder. The automatic “No response” waits until {RULES.noResponseAfterDays / 7} weeks after it.
              </span>
            )}
            {followUpCount > 0 && (
              <span className="hint">{followUpCount} follow-up{followUpCount === 1 ? '' : 's'} sent</span>
            )}
          </label>
          <label>
            Source
            <input name="source" value={form.source} onChange={update} maxLength={200} placeholder="LinkedIn, StepStone, Indeed…" />
          </label>
          <label>
            Salary
            <input name="salary" value={form.salary} onChange={update} maxLength={100} placeholder="e.g. 45.000 €" />
          </label>
          <label className="full">
            Job link
            <input type="url" name="link" value={form.link} onChange={update} maxLength={1000} placeholder="https://…" />
          </label>
          <label className="full">
            Contact person
            <input name="contact" value={form.contact} onChange={update} maxLength={300} placeholder="Name, email, phone" />
          </label>
          <label className="full">
            Notes
            <textarea name="notes" value={form.notes} onChange={update} rows={4} maxLength={5000} />
          </label>
        </div>

        {error && <p className="error">{error}</p>}

        <div className="actions">
          <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
          <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </div>
  );
}
