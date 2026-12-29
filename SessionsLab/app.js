//Written by Ruslan Hakimov and Yosef Halaby

const express = require('express');
const session = require('express-session');
const userRoute = require('./routes/user.js');
const productRoute = require('./routes/product.js');
const app = express();
const port = 3000;

app.use(express.json());

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'my_secret_key',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 5 * 60 * 1000
    }
  })
);

app.use('/user', userRoute);

app.use('/product', productRoute);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: err.message
  });
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});