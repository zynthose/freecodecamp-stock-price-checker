"use strict";

const assert = require("node:assert/strict");
const supertest = require("supertest");
const app = require("../server");

const threads = "/message-board/api/threads/general";
const replies = "/message-board/api/replies/general";
const password = "board-test-password";
const newPost = text => ({ text, delete_password: password });

describe("Anonymous Message Board functional tests", () => {
  let thread_id;
  let reply_id;
  let currentTest;

  beforeEach(function () {
    currentTest = this.currentTest;
    currentTest.assertions = [];
  });

  async function verify(response, status, body) {
    const result = await response;
    assert.equal(result.status, status);
    currentTest.assertions.push({ method: "equal", field: "HTTP status", expected: status });
    if (body !== undefined) {
      assert.equal(result.text, body);
      currentTest.assertions.push({ method: "equal", field: "response body", expected: body });
    }
    return result;
  }

  const request = supertest(app);

  it("creates a new thread", async () => {
    const { body } = await verify(request.post(threads).type("form").send(newPost("Hello")), 201);
    thread_id = body._id;
    assert.ok(thread_id);
    assert.equal(body.text, "Hello");
    assert.equal(body.bumped_on, body.created_on);
  });

  it("views the ten most recently bumped threads with up to three replies each", async function () {
    this.timeout(30000);
    const previewThreads = "/message-board/api/threads/preview";
    const previewReplies = "/message-board/api/replies/preview";
    const first = await verify(request.post(previewThreads).send(newPost("First")), 201);
    await Promise.all(Array.from({ length: 10 }, (_, index) =>
      verify(request.post(previewThreads).send(newPost(`Thread ${index}`)), 201)
    ));
    for (let index = 0; index < 4; index++) {
      await verify(request.post(previewReplies).send({
        ...newPost(`Reply ${index}`), thread_id: first.body._id
      }), 201);
    }
    const { body } = await verify(request.get(previewThreads), 200);
    assert.equal(body.length, 10);
    assert.equal(body[0]._id, first.body._id);
    assert.equal(body[0].replycount, 4);
    assert.deepEqual(body[0].replies.map(reply => reply.text), ["Reply 3", "Reply 2", "Reply 1"]);
    for (const post of [body[0], ...body[0].replies]) {
      assert.equal(post.reported, undefined);
      assert.equal(post.password, undefined);
    }
  });

  it("reports a thread", async () => {
    await verify(request.put(threads).send({ thread_id }), 200, "reported");
  });

  it("creates a reply", async () => {
    const { body } = await verify(request.post(replies).send({ ...newPost("Reply"), thread_id }), 201);
    reply_id = body._id;
    assert.ok(reply_id);
    assert.equal(body.text, "Reply");
  });

  it("views a full thread and its replies", async () => {
    const { body } = await verify(request.get(replies).query({ thread_id }), 200);
    assert.equal(body.replies[0]._id, reply_id);
    assert.equal(body.replies[0].delete_password, undefined);
    assert.equal(body.bumped_on, body.replies[0].created_on);
  });

  it("reports a reply", async () => {
    await verify(request.put(replies).send({ thread_id, reply_id }), 200, "reported");
  });

  it("rejects deleting a reply with the wrong password", async () => {
    await verify(request.delete(replies).send({ thread_id, reply_id, delete_password: "wrong" }),
      200, "incorrect password");
  });

  it("deletes a reply while preserving its position", async () => {
    await verify(request.delete(replies).send({ thread_id, reply_id, delete_password: password }), 200, "success");
    const { body } = await verify(request.get(replies).query({ thread_id }), 200);
    assert.equal(body.replies[0].text, "[deleted]");
  });

  it("rejects deleting a thread with the wrong password", async () => {
    await verify(request.delete(threads).send({ thread_id, delete_password: "wrong" }), 200, "incorrect password");
  });

  it("deletes a thread", async () => {
    await verify(request.delete(threads).send({ thread_id, delete_password: password }), 200, "success");
    await verify(request.get(replies).query({ thread_id }), 404);
  });
});
