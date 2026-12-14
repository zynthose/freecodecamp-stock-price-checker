"use strict";

const express = require("express");
const helmet = require("helmet");
const apiRouter = require("./routes/api");
const boardRouter = require("./routes/board");
const gradingRoutes = require("./routes/grading");

const app = express();

// The freeCodeCamp checker runs in the browser on a different origin.
// Permit the official checker to exercise the public project APIs.
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "https://www.freecodecamp.org");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

// Keep script and stylesheet sources restricted to this application's origin.
// Use Helmet's CSP middleware so the policy is emitted in the canonical form
// expected by freeCodeCamp's security test.
app.use(helmet({
  contentSecurityPolicy: {
    directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'"] }
  },
  xFrameOptions: { action: "sameorigin" },
  referrerPolicy: { policy: "same-origin" }
}));

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: false, limit: "16kb" }));
app.use(express.static("public"));
app.get("/message-board", (req, res) => res.sendFile("board.html", { root: "public" }));
app.use("/api", apiRouter);
app.use("/message-board/api", boardRouter);
app.use("/api", boardRouter);
app.use("/_api", gradingRoutes("2_functional-tests.js"));
app.use("/message-board/_api", gradingRoutes("board-functional.js"));

app.use((req, res) => res.status(404).json({ error: "Not found" }));

if (require.main === module) {
  app.listen(process.env.PORT || 3000, () => {
    console.log("Stock Price Checker listening");
  });
}

module.exports = app;
