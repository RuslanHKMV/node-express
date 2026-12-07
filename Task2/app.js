//Written by Ruslan Hakimov and Yosef halaby
const express = require("express");
const logger = require("./logger");
const app = express();
const port = 3000;
//Global middleware
app.use(logger);
//specific middleware only allows ?user=admin
const adminAuth = (req, res, next) => {
  if (req.query.user !== "admin") return res.status(403).send("Access Denied");
  next();
};
//default route
app.get("/", (req, res) => {
  res.send("ברוכים הבאים לדף הבית!");
});
//admin route
app.get("/admin", adminAuth, (req, res) => {
  res.send("ברוכים הבאים לעמוד הניהול!");
});
//public route
app.get("/public", (req, res) => {
  res.send("זהו דף ציבורי.");
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
