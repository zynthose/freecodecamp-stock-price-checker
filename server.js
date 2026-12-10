"use strict";

const express = require("express");
const helmet = require("helmet");
const apiRouter = require("./routes/api");
const app = express();

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  next();
});

app.use(helmet());
app.use(helmet.contentSecurityPolicy({
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'"]
  }
}));

app.use("/api", apiRouter);
app.get("/", (req, res) => res.type("html").send("<!doctype html><title>Stock Price Checker</title><h1>Stock Price Checker API</h1>"));
app.use((req, res) => res.status(404).json({ error: "Not found" }));

const listener = process.env.NODE_ENV === "test" ? null : app.listen(process.env.PORT || 3000, () => console.log("Stock Price Checker listening"));
module.exports = app;
module.exports.listener = listener;
