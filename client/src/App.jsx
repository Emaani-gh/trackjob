import { useEffect, useState } from 'react';

function App() {
  // "message" is state: when it changes, React re-renders the page
  const [message, setMessage] = useState('Loading...');

  // Runs once when the page loads: ask the Express API for data
  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => setMessage(data.message))
      .catch(() => setMessage('Could not reach the API. Is the server running?'));
  }, []);

  return (
    <div>
      <h1>Job Tracker</h1>
      <p>{message}</p>
    </div>
  );
}

export default App;
