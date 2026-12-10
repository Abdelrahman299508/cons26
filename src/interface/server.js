"use strict";

const http = require("http");
const { Role } = require("../domain/model");
const { demoAccounts } = require("../application/accounts");
const { renderHome, renderLogin, renderProject, renderMessage } = require("./page");
const { sessionCookie, clearCookie, readUserId } = require("./session");

function createServer(app) {
  return http.createServer(async (req, res) => {
    try {
      await route(app, req, res);
    } catch (error) {
      console.error(error.message);
      sendHtml(res, 500, renderMessage("The page could not be loaded."));
    }
  });
}

async function route(app, req, res) {
  const url = new URL(req.url, "http://127.0.0.1");
  const path = decodeURIComponent(url.pathname);
  const user = await currentAccount(app, req);

  if (req.method === "GET" && path === "/login") {
    if (user) {
      redirect(res, "/");
      return;
    }
    sendHtml(res, 200, renderLogin({
      accounts: demoAccounts(),
      error: url.searchParams.get("error"),
    }));
    return;
  }

  if (req.method === "POST" && path === "/login") {
    const body = await readForm(req);
    const result = await app.login({
      email: body.get("email") || "",
      password: body.get("password") || "",
    });
    if (!result.ok) {
      sendHtml(res, 401, renderLogin({ accounts: demoAccounts(), error: result.error }));
      return;
    }
    redirect(res, "/", sessionCookie(result.value.id));
    return;
  }

  if (req.method === "POST" && path === "/logout") {
    redirect(res, "/login", clearCookie());
    return;
  }

  if (!user) {
    redirect(res, "/login");
    return;
  }

  if (req.method === "GET" && path === "/") {
    const listed = await app.listHome({ userId: user.id });
    if (!listed.ok) {
      redirect(res, "/login", clearCookie());
      return;
    }
    sendHtml(res, 200, renderHome({
      user,
      projects: listed.value.projects,
      accountMembers: listed.value.accountMembers,
      managers: listed.value.managers,
      myTasks: listed.value.myTasks,
      error: url.searchParams.get("error"),
      notice: url.searchParams.get("notice"),
    }));
    return;
  }

  if (req.method === "POST" && path === "/projects") {
    const body = await readForm(req);
    const result = await app.createProject({
      userId: user.id,
      name: body.get("name") || "",
      memberIds: body.getAll("memberId"),
    });
    if (!result.ok) {
      const listed = await app.listHome({ userId: user.id });
      sendHtml(res, 400, renderHome({
        user,
        projects: listed.ok ? listed.value.projects : [],
        accountMembers: listed.ok ? listed.value.accountMembers : [],
        managers: listed.ok ? listed.value.managers : [],
        myTasks: listed.ok ? listed.value.myTasks : [],
        error: result.error,
      }));
      return;
    }
    redirect(res, `/projects/${encodeURIComponent(result.value.project.id)}`);
    return;
  }

  const projectPage = path.match(/^\/projects\/([^/]+)$/);
  if (req.method === "GET" && projectPage) {
    await showProject(app, res, user, projectPage[1], url.searchParams);
    return;
  }

  const projectDelete = path.match(/^\/projects\/([^/]+)\/delete$/);
  if (req.method === "POST" && projectDelete) {
    const result = await app.deleteProject({ userId: user.id, projectId: projectDelete[1] });
    if (!result.ok) {
      redirect(res, `/projects/${encodeURIComponent(projectDelete[1])}?error=${encodeURIComponent(result.error)}`);
      return;
    }
    redirect(res, `/?notice=${encodeURIComponent(`${result.value.name} was deleted`)}`);
    return;
  }

  const action = path.match(/^\/projects\/([^/]+)\/tasks(?:\/([^/]+)\/(assign|status|comments|delete))?$/);
  if (req.method === "POST" && action) {
    const projectId = action[1];
    const taskId = action[2] || "";
    const kind = action[3] || "create";
    const body = await readForm(req);
    const result = await runAction(app, kind, { projectId, taskId, userId: user.id, body });
    const params = new URLSearchParams();
    if (!result.ok) {
      params.set("error", result.error);
    } else if (kind === "status" && result.value) {
      params.set("notice", `${result.value.title} is now ${result.value.status}`);
    } else if (kind === "delete" && result.value) {
      params.set("notice", `${result.value.title} was deleted`);
    }
    const query = params.toString();
    redirect(res, `/projects/${encodeURIComponent(projectId)}${query ? `?${query}` : ""}`);
    return;
  }

  sendHtml(res, 404, renderMessage("That page does not exist.", user));
}

async function currentAccount(app, req) {
  const userId = readUserId(req.headers.cookie);
  if (!userId) {
    return null;
  }
  const found = await app.currentUser(userId);
  return found.ok ? found.value : null;
}

async function showProject(app, res, user, projectId, searchParams) {
  const loaded = await app.loadBoard({ projectId });
  if (!loaded.ok) {
    sendHtml(res, 404, renderMessage(loaded.error, user));
    return;
  }

  const actor = await app.loadActor({ userId: user.id, projectId });
  if (!actor) {
    sendHtml(res, 403, renderMessage("You are not on this project.", user));
    return;
  }

  let myTasks = [];
  if (actor.role === Role.MEMBER || actor.role === Role.MANAGER) {
    const mine = await app.listMyTasks({ memberId: actor.id });
    myTasks = mine.ok ? mine.value.tasks : [];
  }

  sendHtml(res, 200, renderProject({
    user,
    project: loaded.value.project,
    members: loaded.value.members,
    board: loaded.value.board,
    actor,
    myTasks,
    error: searchParams.get("error"),
    notice: searchParams.get("notice"),
  }));
}

async function runAction(app, kind, { projectId, taskId, userId, body }) {
  if (kind === "create") {
    return app.addTask({
      userId,
      projectId,
      title: body.get("title") || "",
      dueDate: body.get("dueDate") || "",
    });
  }
  if (kind === "assign") {
    return app.assignTask({
      userId,
      taskId,
      assigneeId: body.get("assigneeId") || "",
    });
  }
  if (kind === "status") {
    return app.changeStatus({
      userId,
      taskId,
      nextStatus: body.get("nextStatus") || "",
    });
  }
  if (kind === "delete") {
    return app.deleteTask({ userId, taskId });
  }
  return app.addComment({
    userId,
    taskId,
    text: body.get("text") || "",
  });
}

function readForm(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(new URLSearchParams(Buffer.concat(chunks).toString("utf8"))));
    req.on("error", reject);
  });
}

function sendHtml(res, status, html) {
  res.writeHead(status, { "content-type": "text/html; charset=utf-8" });
  res.end(html);
}

function redirect(res, location, setCookie) {
  const headers = { location };
  if (setCookie) {
    headers["set-cookie"] = setCookie;
  }
  res.writeHead(303, headers);
  res.end();
}

module.exports = { createServer };
