"use strict";

const express = require("express");
const { randomBytes, randomUUID, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");

const router = express.Router();
const derive = promisify(scrypt);
const boards = new Map();

function publicPost({ password, reported, ...post }) {
  return post;
}

function publicThread(thread, preview = false) {
  const replies = (preview ? thread.replies.slice(-3) : thread.replies.slice()).reverse();
  return { ...publicPost(thread), replies: replies.map(publicPost), replycount: thread.replies.length };
}

async function newPost({ text, delete_password }) {
  if (typeof text !== "string" || !text.trim() || text.length > 4000 ||
      typeof delete_password !== "string" || !delete_password || delete_password.length > 128) {
    return null;
  }
  const salt = randomBytes(16);
  return {
    _id: randomUUID(),
    text: text.trim(),
    created_on: new Date().toISOString(),
    reported: false,
    password: { salt, hash: await derive(delete_password, salt, 32) }
  };
}

async function passwordMatches(post, candidate) {
  if (typeof candidate !== "string" || candidate.length > 128) return false;
  return timingSafeEqual(post.password.hash, await derive(candidate, post.password.salt, 32));
}

function handle(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
}

router.param("board", (req, res, next, name) => {
  if (!/^[\w-]{1,64}$/.test(name)) return res.status(400).send("invalid board");
  req.boardName = name;
  next();
});

function findThread(req) {
  const id = req.query.thread_id ?? req.body?.thread_id ?? req.body?.report_id;
  return boards.get(req.boardName)?.get(id);
}

function mutatePost(locate, remove) {
  return handle(async (req, res) => {
    const post = locate(req);
    if (!post) return res.status(404).send("not found");
    if (req.method === "PUT") {
      post.reported = true;
      return res.send("reported");
    } else {
      if (!(await passwordMatches(post, req.body?.delete_password))) return res.send("incorrect password");
      remove(req, post);
    }
    res.send("success");
  });
}

const changeThread = mutatePost(findThread, (req, post) => boards.get(req.boardName).delete(post._id));
const changeReply = mutatePost(
  req => findThread(req)?.replies.find(reply => reply._id === req.body?.reply_id),
  (req, post) => { post.text = "[deleted]"; }
);

router.route("/threads/:board")
  .get((req, res) => {
    const threads = Array.from(boards.get(req.boardName)?.values() ?? []).reverse();
    threads.sort((a, b) => b.bumped_on.localeCompare(a.bumped_on));
    res.json(threads.slice(0, 10).map(thread => publicThread(thread, true)));
  })
  .post(handle(async (req, res) => {
    const post = await newPost(req.body ?? {});
    if (!post) return res.status(400).send("text and delete password required");
    const thread = { ...post, bumped_on: post.created_on, replies: [] };
    if (!boards.has(req.boardName)) boards.set(req.boardName, new Map());
    boards.get(req.boardName).set(thread._id, thread);
    res.status(201).json(publicThread(thread));
  }))
  .put(changeThread)
  .delete(changeThread);

router.route("/replies/:board")
  .get((req, res) => {
    const thread = findThread(req);
    if (!thread) return res.status(404).send("not found");
    res.json(publicThread(thread));
  })
  .post(handle(async (req, res) => {
    const reply = await newPost(req.body ?? {});
    if (!reply) return res.status(400).send("text and delete password required");
    const thread = findThread(req);
    if (!thread) return res.status(404).send("not found");
    thread.replies.push(reply);
    thread.bumped_on = reply.created_on;
    res.status(201).json(publicPost(reply));
  }))
  .put(changeReply)
  .delete(changeReply);

module.exports = router;
