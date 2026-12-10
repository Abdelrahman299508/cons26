"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");
const { Role } = require("../../src/domain/model");
const { createApplication } = require("../../src/application");
const { hashPassword } = require("../../src/application/passwords");
const { createServer } = require("../../src/interface/server");

function memoryRepositories() {
  const data = {
    projects: [],
    members: [],
    tasks: [],
    comments: [],
    users: [
      {
        id: "user-ada",
        name: "Ada",
        email: "ada@taskboard.test",
        passwordHash: hashPassword("Manager123"),
        role: Role.MANAGER,
      },
      {
        id: "user-sam",
        name: "Sam",
        email: "sam@taskboard.test",
        passwordHash: hashPassword("Member123"),
        role: Role.MEMBER,
      },
    ],
  };
  return {
    data,
    projects: {
      async insert(project) {
        data.projects.push(project);
        return project;
      },
      async findById(id) {
        return data.projects.find((project) => project.id === id) || null;
      },
      async findAll() {
        return data.projects.slice().sort((a, b) => a.name.localeCompare(b.name));
      },
      async findByCreatedById(createdById) {
        return data.projects
          .filter((project) => project.createdById === createdById)
          .sort((a, b) => a.name.localeCompare(b.name));
      },
      async deleteById(id) {
        data.projects = data.projects.filter((project) => project.id !== id);
      },
    },
    members: {
      async insert(member) {
        data.members.push(member);
        return member;
      },
      async findById(id) {
        return data.members.find((member) => member.id === id) || null;
      },
      async findByProjectId(projectId) {
        return data.members.filter((member) => member.projectId === projectId);
      },
      async findByUserId(userId) {
        return data.members.filter((member) => member.userId === userId);
      },
      async deleteByProjectId(projectId) {
        data.members = data.members.filter((member) => member.projectId !== projectId);
      },
    },
    tasks: {
      async insert(task) {
        data.tasks.push(task);
        return task;
      },
      async update(task) {
        const index = data.tasks.findIndex((stored) => stored.id === task.id);
        data.tasks[index] = task;
        return task;
      },
      async findById(id) {
        return data.tasks.find((task) => task.id === id) || null;
      },
      async findByProjectId(projectId) {
        return data.tasks.filter((task) => task.projectId === projectId);
      },
      async findByAssigneeId(assigneeId) {
        return data.tasks
          .filter((task) => task.assigneeId === assigneeId)
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      },
      async deleteById(id) {
        data.tasks = data.tasks.filter((task) => task.id !== id);
      },
      async deleteByProjectId(projectId) {
        data.tasks = data.tasks.filter((task) => task.projectId !== projectId);
      },
    },
    comments: {
      async insert(comment) {
        data.comments.push({ ...comment });
        return comment;
      },
      async findByTaskId(taskId) {
        return data.comments
          .filter((comment) => comment.taskId === taskId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      },
      async deleteByTaskId(taskId) {
        data.comments = data.comments.filter((comment) => comment.taskId !== taskId);
      },
    },
    users: {
      async insert(user) {
        data.users.push(user);
        return user;
      },
      async findById(id) {
        return data.users.find((user) => user.id === id) || null;
      },
      async findByEmail(email) {
        return data.users.find((user) => user.email === String(email || "").toLowerCase()) || null;
      },
      async findByRole(role) {
        return data.users.filter((user) => user.role === role);
      },
      async count() {
        return data.users.length;
      },
    },
  };
}

function request(base, method, path, body, cookie) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, base);
    const headers = {};
    if (body) headers["content-type"] = "application/x-www-form-urlencoded";
    if (cookie) headers.cookie = cookie;
    const req = http.request(url, { method, headers }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => {
        const raw = res.headers["set-cookie"];
        const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
        const setCookie = list.find((item) => item.startsWith("taskboard="));
        resolve({
          status: res.statusCode,
          location: res.headers.location || "",
          body: Buffer.concat(chunks).toString("utf8"),
          cookie: setCookie ? setCookie.split(";")[0] : "",
        });
      });
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

test("a manager and a member can finish one task through the pages", async () => {
  const repositories = memoryRepositories();
  const server = createServer(createApplication(repositories));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const locked = await request(base, "GET", "/");
    assert.equal(locked.status, 303);
    assert.equal(locked.location, "/login");

    const managerLogin = await request(
      base,
      "POST",
      "/login",
      "email=ada@taskboard.test&password=Manager123"
    );
    assert.equal(managerLogin.status, 303);
    const managerCookie = managerLogin.cookie;

    const created = await request(
      base,
      "POST",
      "/projects",
      "name=Demo&memberId=user-sam",
      managerCookie
    );
    assert.equal(created.status, 303);
    const projectId = created.location.match(/\/projects\/([^?]+)/)[1];

    const empty = await request(
      base,
      "POST",
      `/projects/${projectId}/tasks`,
      "title=&dueDate=2027-01-15",
      managerCookie
    );
    assert.match(empty.location, /Title\+is\+required/);
    assert.equal(repositories.data.tasks.length, 0);

    const added = await request(
      base,
      "POST",
      `/projects/${projectId}/tasks`,
      "title=Set%20the%20beams&dueDate=2027-01-15",
      managerCookie
    );
    assert.equal(added.status, 303);
    assert.equal(repositories.data.tasks.length, 1);
    const taskId = repositories.data.tasks[0].id;
    const sam = repositories.data.members.find((member) => member.name === "Sam").id;

    const assigned = await request(
      base,
      "POST",
      `/projects/${projectId}/tasks/${taskId}/assign`,
      `assigneeId=${sam}`,
      managerCookie
    );
    assert.equal(assigned.status, 303);
    assert.equal(assigned.location.includes("error="), false);

    const memberLogin = await request(
      base,
      "POST",
      "/login",
      "email=sam@taskboard.test&password=Member123"
    );
    const memberCookie = memberLogin.cookie;

    const skipped = await request(
      base,
      "POST",
      `/projects/${projectId}/tasks/${taskId}/status`,
      "nextStatus=Done",
      memberCookie
    );
    assert.match(skipped.location, /Status\+can\+only\+move/);
    assert.equal(repositories.data.tasks[0].status, "To Do");

    const moved = await request(
      base,
      "POST",
      `/projects/${projectId}/tasks/${taskId}/status`,
      "nextStatus=In%20Progress",
      memberCookie
    );
    assert.match(moved.location, /is\+now\+In\+Progress/);

    await request(
      base,
      "POST",
      `/projects/${projectId}/tasks/${taskId}/comments`,
      "text=Beams%20arrived",
      memberCookie
    );
    await request(
      base,
      "POST",
      `/projects/${projectId}/tasks/${taskId}/comments`,
      "text=Beams%20set",
      memberCookie
    );

    const managerPage = await request(base, "GET", `/projects/${projectId}`, null, managerCookie);
    const memberPage = await request(base, "GET", `/projects/${projectId}`, null, memberCookie);
    assert.match(managerPage.body, /Set the beams/);
    assert.match(managerPage.body, /class="board"/);
    assert.match(memberPage.body, /Now: In Progress/);
    assert.match(memberPage.body, /Beams arrived[\s\S]*Beams set/);
    assert.equal(memberPage.body.includes("Add a task"), false);
    assert.match(memberPage.body, /class="board"/);
    assert.equal(memberPage.body.includes("Delete task"), false);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});
