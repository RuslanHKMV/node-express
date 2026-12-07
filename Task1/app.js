//Written by Ruslan Hakimov and Yosef halaby
const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Two global middleware functions for all routes
app.use((req, res, next) => {
  console.log('Hello1');
  next();
});

app.use((req, res, next) => {
  console.log('Hello2');
  next();
});

// Any route starting with /users
app.use('/users', (req, res) => {
  const htmlPath = path.join(__dirname, 'views', 'users.html');
  fs.readFile(htmlPath, 'utf8', (err, html) => {
    if (err) {
      return res.status(500).send('Failed to load users HTML');
    }
    res.send(html);
  });
});

// Any other route
app.use('/', (req, res) => {
  const htmlPath = path.join(__dirname, 'views', 'other.html');
  fs.readFile(htmlPath, 'utf8', (err, html) => {
    if (err) {
      return res.status(500).send('Failed to load other HTML');
    }
    res.send(html);
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});