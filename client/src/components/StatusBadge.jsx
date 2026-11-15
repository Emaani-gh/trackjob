import { statusClass } from '../constants';

// Pill with a coloured dot showing the status
export default function StatusBadge({ status }) {
  return (
    <span className={`badge ${statusClass(status)}`}>
      <span className="dot" aria-hidden="true" />
      {status}
    </span>
  );
}
