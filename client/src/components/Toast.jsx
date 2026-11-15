import { useEffect } from 'react';

// Small message at the bottom of the screen, with an optional "Undo" button.
// Disappears by itself after 6 seconds.
export default function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(onClose, 6000);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  async function undo() {
    onClose();
    try {
      await toast.undo();
    } catch (err) {
      window.alert('Could not undo: ' + err.message);
    }
  }

  return (
    <div className="toast" role="status" key={toast.id}>
      <span>{toast.message}</span>
      {toast.undo && <button type="button" className="toast-undo" onClick={undo}>Undo</button>}
      <button type="button" className="toast-close" onClick={onClose} aria-label="Close">×</button>
    </div>
  );
}
