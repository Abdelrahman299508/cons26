"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { Role, Status } = require("../../src/domain/model");
const { createApplication } = require("../../src/application");
const { hashPassword } = require("../../src/application/passwords");

function memoryRepositories() {
  const data = {
    projects: [],
    members: [],
    tasks: [],
    comments: [],
    users: [
      { id: "admin", name: "Admin", email: "admin@taskboard.test", role: Role.ADMIN, passwordHash: hashPassword("Admin123") },
      { id: "manager-1", name: "Manager 1", email: "manager1@taskboard.test", role: Role.MANAGER, passwordHash: hashPassword("Manager123") },
      { id: "manager-2", name: "Manager 2", email: "manager2@taskboard.test", role: Role.MANAGER, passwordHash: hashPassword("Manager123") },
      { id: "member-1", name: "Member 01", email: "member01@taskboard.test", role: Role.MEMBER, passwordHash: hashPassword("Member123") },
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
        return data.projects.slice();
      },
      async findByCreatedById(createdById) {
        return data.projects.filter((project) => project.createdById === createdById);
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
        return data.tasks.filter((task) => task.assigneeId === assigneeId);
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
        return data.comments.filter((comment) => comment.taskId === taskId);
      },
      async deleteByTaskId(taskId) {
        data.comments = data.comments.filter((comment) => comment.taskId !== taskId);
      },
    },
    users: {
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

test("a wrong password is rejected and the password hash stays off the result", async () => {
  const app = createApplication(memoryRepositories());
  const bad = await app.login({ email: "admin@taskboard.test", password: "nope" });
  assert.deepEqual(bad, { ok: false, error: "Email or password is wrong" });

  const good = await app.login({ email: " Admin@Taskboard.test ", password: "Admin123" });
  assert.equal(good.ok, true);
  assert.equal(good.value.role, Role.ADMIN);
  assert.equal(good.value.passwordHash, undefined);
});

test("a manager sees and deletes only projects that manager created", async () => {
  const repositories = memoryRepositories();
  const app = createApplication(repositories);
  const created = await app.createProject({
    userId: "manager-1",
    name: "Yard",
    memberIds: ["member-1"],
  });
  assert.equal(created.ok, true);
  const projectId = created.value.project.id;

  const ownerHome = await app.listHome({ userId: "manager-1" });
  const otherHome = await app.listHome({ userId: "manager-2" });
  const memberHome = await app.listHome({ userId: "member-1" });
  const adminHome = await app.listHome({ userId: "admin" });
  assert.deepEqual(ownerHome.value.projects.map((project) => project.name), ["Yard"]);
  assert.deepEqual(otherHome.value.projects, []);
  assert.deepEqual(memberHome.value.projects.map((project) => project.name), ["Yard"]);
  assert.deepEqual(memberHome.value.myTasks, []);
  assert.equal(adminHome.value.projects.some((project) => project.id === projectId), true);

  const rejected = await app.deleteProject({ userId: "manager-2", projectId });
  assert.equal(rejected.ok, false);
  assert.equal(repositories.data.projects.length, 1);

  const removed = await app.deleteProject({ userId: "manager-1", projectId });
  assert.equal(removed.ok, true);
  assert.equal(repositories.data.projects.length, 0);
  assert.deepEqual((await app.listHome({ userId: "member-1" })).value.projects, []);
  assert.deepEqual((await app.listHome({ userId: "member-1" })).value.myTasks, []);
  assert.deepEqual((await app.listHome({ userId: "manager-1" })).value.projects, []);
  assert.equal((await app.loadBoard({ projectId })).ok, false);
});

test("an admin delete removes the project from the manager and the member", async () => {
  const app = createApplication(memoryRepositories());
  const created = await app.createProject({
    userId: "manager-1",
    name: "Yard",
    memberIds: ["member-1"],
  });
  const projectId = created.value.project.id;
  const member = created.value.members.find((person) => person.role === Role.MEMBER);
  const task = await app.addTask({
    userId: "manager-1",
    projectId,
    title: "Set the beams",
    dueDate: "2027-01-15",
  });
  await app.assignTask({ userId: "manager-1", taskId: task.value.id, assigneeId: member.id });
  assert.equal((await app.listHome({ userId: "member-1" })).value.myTasks.length, 1);

  const removed = await app.deleteProject({ userId: "admin", projectId });
  assert.equal(removed.ok, true);
  const memberHome = await app.listHome({ userId: "member-1" });
  const managerHome = await app.listHome({ userId: "manager-1" });
  const adminHome = await app.listHome({ userId: "admin" });
  assert.deepEqual(memberHome.value.projects, []);
  assert.deepEqual(memberHome.value.myTasks, []);
  assert.deepEqual(managerHome.value.projects, []);
  assert.equal(adminHome.value.projects.some((project) => project.id === projectId), false);
  assert.equal((await app.loadBoard({ projectId })).ok, false);
});

test("a member sees a task only after it is assigned to that member", async () => {
  const app = createApplication(memoryRepositories());
  const created = await app.createProject({
    userId: "manager-1",
    name: "Yard",
    memberIds: ["member-1"],
  });
  const projectId = created.value.project.id;
  const member = created.value.members.find((person) => person.role === Role.MEMBER);
  const task = await app.addTask({
    userId: "manager-1",
    projectId,
    title: "Set the beams",
    dueDate: "2027-01-15",
  });
  const before = await app.listHome({ userId: "member-1" });
  assert.deepEqual(before.value.myTasks, []);
  assert.equal(before.value.projects[0].board[Status.TODO][0].title, "Set the beams");
  assert.equal(before.value.projects[0].board[Status.TODO][0].mine, false);

  await app.assignTask({ userId: "manager-1", taskId: task.value.id, assigneeId: member.id });
  const after = await app.listHome({ userId: "member-1" });
  assert.deepEqual(after.value.myTasks.map((item) => item.title), ["Set the beams"]);
  assert.equal(after.value.projects[0].board[Status.TODO][0].mine, true);

  const blocked = await app.addTask({
    userId: "member-1",
    projectId,
    title: "Extra",
    dueDate: "2027-01-15",
  });
  assert.equal(blocked.ok, false);
});

test("a member sees another member's task and its status on the same project", async () => {
  const repositories = memoryRepositories();
  repositories.data.users.push({
    id: "member-2",
    name: "Member 02",
    email: "member02@taskboard.test",
    role: Role.MEMBER,
    passwordHash: "unused",
  });
  const app = createApplication(repositories);
  const created = await app.createProject({
    userId: "manager-1",
    name: "Yard",
    memberIds: ["member-1", "member-2"],
  });
  const projectId = created.value.project.id;
  const other = created.value.members.find((person) => person.userId === "member-2");
  const task = await app.addTask({
    userId: "manager-1",
    projectId,
    title: "Pour the footing",
    dueDate: "2027-01-20",
  });
  await app.assignTask({ userId: "manager-1", taskId: task.value.id, assigneeId: other.id });
  await app.changeStatus({ userId: "member-2", taskId: task.value.id, nextStatus: Status.IN_PROGRESS });

  const home = await app.listHome({ userId: "member-1" });
  const card = home.value.projects[0].board[Status.IN_PROGRESS][0];
  assert.equal(card.title, "Pour the footing");
  assert.equal(card.assigneeName, "Member 02");
  assert.equal(card.mine, false);
  assert.deepEqual(home.value.myTasks, []);
});
