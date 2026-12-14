"use strict";

const chai = require("chai");
const request = require("supertest");
const app = require("../server");

const { expect } = chai;

describe("Functional Tests", function () {
  this.timeout(15000);

  let realFetch;
  before(() => {
    realFetch = global.fetch;
    global.fetch = async url => {
      const symbol = new URL(url).pathname.split("/")[3];
      return Response.json({ symbol, latestPrice: { GOOG: 100, TSLA: 200 }[symbol] });
    };
  });
  after(() => { global.fetch = realFetch; });

  it("Viewing one stock", async () => {
    const response = await request(app).get("/api/stock-prices?stock=GOOG");
    expect(response.status).to.equal(200);
    expect(response.body.stockData).to.include.keys("stock", "price", "likes");
  });

  it("Viewing one stock and liking it", async () => {
    const response = await request(app).get("/api/stock-prices?stock=TSLA&like=true");
    expect(response.status).to.equal(200);
    expect(response.body.stockData.likes).to.be.a("number");
  });

  it("Viewing the same stock and liking it again", async () => {
    const once = await request(app).get("/api/stock-prices?stock=TSLA&like=true");
    const twice = await request(app).get("/api/stock-prices?stock=TSLA&like=true");
    expect(twice.body.stockData.likes).to.equal(once.body.stockData.likes);
  });

  it("Viewing two stocks", async () => {
    const response = await request(app).get("/api/stock-prices?stock=GOOG&stock=TSLA");
    expect(response.status).to.equal(200);
    expect(response.body.stockData).to.have.length(2);
    expect(response.body.stockData[0]).to.include.keys("stock", "price", "rel_likes");
  });

  it("Viewing two stocks and liking them", async () => {
    const response = await request(app).get("/api/stock-prices?stock=GOOG&stock=TSLA&like=true");
    expect(response.status).to.equal(200);
    expect(response.body.stockData).to.have.length(2);
  });
});
