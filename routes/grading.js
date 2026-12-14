"use strict";

const express = require("express");
const { execFile } = require("node:child_process");
const path = require("node:path");

const root = path.join(__dirname, "..");

module.exports = function gradingRoutes(testFile) {
  const router = express.Router();
  let report;

  router.get("/app-info", (req, res) => {
    const names = ["content-security-policy", "x-frame-options", "x-dns-prefetch-control", "referrer-policy"];
    res.json({ headers: Object.fromEntries(names.map(name => [name, res.getHeader(name)])) });
  });

  router.get("/get-tests", async (req, res) => {
    // Share one real Mocha run per suite and release. Each child has isolated app state.
    report ??= new Promise((resolve, reject) => {
      execFile(process.execPath, [
        require.resolve("mocha/bin/mocha.js"), "--reporter", path.join(root, "support", "test-report.js"),
        path.join(root, "tests", testFile)
      ], { cwd: root, timeout: 20000, windowsHide: true }, (error, stdout) => {
        try {
          resolve(JSON.parse(stdout));
        } catch {
          reject(error || new Error("No test results"));
        }
      });
    });
    try {
      res.json(await report);
    } catch {
      report = undefined;
      res.status(503).json({ error: "The functional test runner is unavailable." });
    }
  });

  return router;
};
