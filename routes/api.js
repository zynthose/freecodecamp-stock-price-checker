"use strict";

const express = require("express");
const crypto = require("crypto");

const router = express.Router();
const likesByStock = new Map();

function anonymizedClientId(request) {
  const forwarded = request.headers["x-forwarded-for"];
  const address = Array.isArray(forwarded) ? forwarded[0] : (forwarded || request.ip || "unknown");
  // Store only a salted one-way digest, never a raw IP address.
  return crypto.createHash("sha256").update(`stock-checker:${address}`).digest("hex");
}

async function lookupStock(symbol) {
  const response = await fetch(
    `https://stock-price-checker-proxy.freecodecamp.rocks/v1/stock/${encodeURIComponent(symbol)}/quote`
  );
  if (!response.ok) throw new Error(`Quote service returned ${response.status}`);
  const quote = await response.json();
  const price = Number(quote.latestPrice ?? quote.price);
  if (!Number.isFinite(price)) throw new Error("No price returned");
  return { stock: String(quote.symbol || symbol).toUpperCase(), price };
}

function addLike(stock, clientId, enabled) {
  if (!enabled) return likesByStock.get(stock)?.size || 0;
  if (!likesByStock.has(stock)) likesByStock.set(stock, new Set());
  likesByStock.get(stock).add(clientId);
  return likesByStock.get(stock).size;
}

router.get("/stock-prices", async (req, res) => {
  const requested = Array.isArray(req.query.stock) ? req.query.stock : [req.query.stock];
  const stocks = requested.filter(Boolean).map(value => String(value).trim().toUpperCase());
  if (stocks.length < 1 || stocks.length > 2) {
    return res.status(400).json({ error: "Provide one or two stock symbols." });
  }

  try {
    const clientId = anonymizedClientId(req);
    const liked = req.query.like === "true" || req.query.like === true;
    const data = await Promise.all(stocks.map(async symbol => {
      const quote = await lookupStock(symbol);
      return { ...quote, likes: addLike(quote.stock, clientId, liked) };
    }));

    if (data.length === 1) return res.json({ stockData: data[0] });
    return res.json({
      stockData: data.map((entry, index) => ({
        stock: entry.stock,
        price: entry.price,
        rel_likes: entry.likes - data[1 - index].likes
      }))
    });
  } catch (error) {
    return res.status(502).json({ error: "Unable to retrieve that stock quote." });
  }
});

module.exports = router;
module.exports._resetLikesForTests = () => likesByStock.clear();
