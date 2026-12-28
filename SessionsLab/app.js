const express = require('express');

const app = express();
const userRoute = require('./routes/user.js')
const port = 3000;

app.use(express.json());

app.use('/user', userRoute);



app.use((err, req, res, next) => {
 console.error(err); // Log the error
 res.status(500).json({
 error: 'Internal Server Error',
 message: err.message,
 });
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});