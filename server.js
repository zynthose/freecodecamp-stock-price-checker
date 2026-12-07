"use strict";

const express = require("express");
const helmet = require("helmet");
const apiRouter = require("./routes/api");

const app = express();

// The challenge requires scripts and styles to be served only by this app.
app.use(helmet.contentSecurityPolicy({
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'"],
    imgSrc: ["'self'", "data:"],
    connectSrc: ["'self'"]
  }
}));

app.use(express.static("public"));
app.use("/api", apiRouter);

app.use((req, res) => res.status(404).json({ error: "Not found" }));

const listener = process.env.NODE_ENV === "test"
  ? null
  : app.listen(process.env.PORT || 3000, () => {
    console.log("Stock Price Checker listening");
  });

module.exports = app;
module.exports.listener = listener;
