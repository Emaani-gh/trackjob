const express = require('express');   // load Express
const app = express();                 // create the app

// A test route: when someone visits /api/health, send back JSON
app.get('/api/health', (req, res) => {
  res.json({ message: 'Hello from Express!' });
});

// Start listening on port 3000
app.listen(3000, () => console.log('API running on http://localhost:3000'));
