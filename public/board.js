"use strict";

const base = "/message-board/api";
const threads = document.querySelector("#threads");
const status = document.querySelector("#status");
const template = document.querySelector("#thread-template");

async function request(path, data) {
  const response = await fetch(base + path, data && {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

async function refresh() {
  const posts = await request("/threads/general");
  threads.replaceChildren(...posts.map(post => {
    const article = template.content.firstElementChild.cloneNode(true);
    article.querySelector("h2").textContent = post.text;
    const show = article.querySelector("[data-show]");
    show.textContent = `View replies (${post.replycount})`;
    show.addEventListener("click", async () => {
      try {
        const thread = await request("/replies/general?thread_id=" + encodeURIComponent(post._id));
        const items = thread.replies.map(reply => {
          const item = document.createElement("li");
          item.textContent = reply.text;
          return item;
        });
        article.querySelector("ul").replaceChildren(...items);
      } catch (error) {
        status.textContent = error.message;
      }
    });
    bindForm(article.querySelector("form"), "/replies/general", { thread_id: post._id });
    return article;
  }));
}

function bindForm(form, path, defaults) {
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = form.querySelector("button");
    submit.disabled = true;
    try {
      await request(path, { ...defaults, ...Object.fromEntries(new FormData(form)) });
      form.reset();
      status.textContent = "Posted.";
      await refresh();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });
}

bindForm(document.querySelector("#thread-form"), "/threads/general");
refresh().catch(error => { status.textContent = error.message; });
