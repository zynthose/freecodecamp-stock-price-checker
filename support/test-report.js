"use strict";

module.exports = class TestReport {
  constructor(runner) {
    const results = [];
    runner.on("test end", test => {
      results.push({
        title: test.title,
        fullTitle: test.fullTitle(),
        duration: test.duration,
        state: test.state ?? "pending",
        assertions: test.assertions ?? []
      });
    });
    runner.once("end", () => { process.stdout.write(JSON.stringify(results)); });
  }
};
