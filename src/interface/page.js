"use strict";

const { Status, Role } = require("../domain/model");
const { calendarToday } = require("../domain/rules");

const COLUMNS = [Status.TODO, Status.IN_PROGRESS, Status.DONE];

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function layout({ title, body, user }) {
  const account = user
    ? `<div class="who"><span class="pill">${escapeHtml(user.name)}</span><span class="role-label">${escapeHtml(user.role)}</span><a href="/">Home</a><form method="post" action="/logout"><button class="secondary" type="submit">Log out</button></form></div>`
    : "";
  const role = user ? user.role : "guest";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>
    :root { color-scheme: light; --ink: #1c1915; --paper: #f6f1e8; --card: #fffdf8; --line: #e3d7c6; --muted: #6b6258; --green: #1f4d3a; --gold: #8a5a12; --blue: #1e4d6b; }
    * { box-sizing: border-box; }
    body { margin: 0; font: 16px/1.5 Georgia, "Iowan Old Style", serif; color: var(--ink); background: radial-gradient(circle at top left, #fffaf2, var(--paper) 42%); }
    body.role-admin { background: radial-gradient(circle at top, #2a2118 0, #2a2118 148px, var(--paper) 148px); }
    a { color: var(--green); }
    header, main { width: min(1120px, calc(100% - 32px)); margin: 0 auto; }
    header { display: flex; justify-content: space-between; gap: 16px; align-items: center; padding: 22px 0 8px; }
    body.role-admin header { color: #f6f1e8; }
    body.role-admin header a { color: #f0d7a4; }
    h1, h2, h3 { font-family: "Avenir Next", "Segoe UI", sans-serif; font-weight: 650; letter-spacing: 0; }
    h1 { font-size: 1.7rem; margin: 0; }
    h2 { font-size: 1.2rem; margin: 0 0 12px; }
    h3 { font-size: 1rem; margin: 0 0 6px; }
    .panel { background: var(--card); border: 1px solid var(--line); border-radius: 18px; padding: 18px; margin: 16px 0; box-shadow: 0 10px 30px rgba(48, 34, 16, 0.04); }
    .error { background: #fff1ee; border-color: #e7b2a8; color: #6d2418; }
    .notice { background: #eef6f1; border-color: #b7d4c4; color: var(--green); }
    .status { margin: 6px 0; font-family: "Avenir Next", "Segoe UI", sans-serif; font-weight: 650; }
    form { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; }
    form.stack { display: grid; max-width: 420px; }
    label { display: grid; gap: 4px; font-family: "Avenir Next", "Segoe UI", sans-serif; font-size: 0.82rem; }
    input, select, button, textarea { font: inherit; color: inherit; }
    input, select, textarea { background: #fff; border: 1px solid #cfc3b0; border-radius: 10px; padding: 10px 12px; }
    textarea { width: 100%; min-height: 64px; }
    button, .open { background: var(--green); color: #f7f3ea; border: 0; border-radius: 10px; padding: 9px 12px; cursor: pointer; text-decoration: none; font-family: "Avenir Next", "Segoe UI", sans-serif; }
    button.danger { background: #6d2418; }
    button.secondary, .open.quiet { background: transparent; color: var(--green); border: 1px solid var(--green); }
    body.role-admin button.secondary { color: #f0d7a4; border-color: #f0d7a4; }
    .who { display: flex; gap: 12px; align-items: center; }
    .pill, .role-label { font-family: "Avenir Next", "Segoe UI", sans-serif; font-size: 0.82rem; }
    .pill { background: #fff; border-radius: 999px; padding: 4px 10px; }
    body.role-admin .pill { color: var(--ink); }
    .role-label { text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); }
    body.role-admin .role-label { color: #f0d7a4; }
    header form { margin: 0; }
    .hero { border-radius: 22px; padding: 22px; margin-top: 12px; color: #f7f3ea; }
    .hero.admin { background: linear-gradient(135deg, #3b2a18, #1c1915); }
    .hero.manager { background: linear-gradient(135deg, #1f4d3a, #16382b); }
    .hero.member { background: linear-gradient(135deg, #1e4d6b, #16384e); }
    .hero h2, .hero p { color: inherit; }
    .eyebrow { margin: 0 0 6px; font-family: "Avenir Next", "Segoe UI", sans-serif; letter-spacing: 0.12em; text-transform: uppercase; font-size: 0.75rem; }
    .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .stat { background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 16px; }
    .stat strong { display: block; font-family: "Avenir Next", "Segoe UI", sans-serif; font-size: 1.8rem; }
    .stat span { color: var(--muted); }
    .project-list { display: grid; gap: 10px; }
    .project-card { display: flex; justify-content: space-between; gap: 16px; align-items: center; background: #fff; border: 1px solid var(--line); border-radius: 16px; padding: 14px; }
    .project-card h3 { margin: 0 0 4px; }
    .card-actions { display: flex; gap: 8px; align-items: center; }
    .card-actions form { margin: 0; }
    .board { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .column { background: #efe7da; border-radius: 16px; padding: 12px; }
    .card, .mini { background: var(--card); border-radius: 14px; padding: 12px; margin-top: 10px; transition: transform 0.18s ease, box-shadow 0.18s ease; }
    .card:hover, .mini:hover { transform: translateY(-3px); box-shadow: 0 14px 28px rgba(48, 34, 16, 0.1); }
    .card.mine, .mini.mine { box-shadow: inset 0 0 0 2px #1e4d6b; }
    .card p, .card li { margin: 4px 0; }
    .column { position: relative; }
    .column[data-status="To Do"] { border-top: 4px solid #c4a46a; }
    .column[data-status="In Progress"] { border-top: 4px solid #1e4d6b; }
    .column[data-status="Done"] { border-top: 4px solid #1f4d3a; }
    .count { display: inline-grid; place-items: center; min-width: 1.4rem; height: 1.4rem; margin-left: 6px; border-radius: 999px; background: rgba(28, 25, 21, 0.08); font-size: 0.75rem; }
    .meter { display: flex; height: 10px; overflow: hidden; border-radius: 999px; background: #efe7da; margin: 8px 0; }
    .seg { display: block; height: 100%; }
    .seg.todo { background: #c4a46a; }
    .seg.progress { background: #1e4d6b; }
    .seg.done { background: #1f4d3a; }
    .filters { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0 4px; }
    button.filter { background: #fff; color: var(--ink); border: 1px solid var(--line); }
    button.filter.on { background: var(--ink); color: #f7f3ea; }
    .mini { display: grid; gap: 4px; color: inherit; text-decoration: none; }
    .who-line { display: flex; gap: 8px; align-items: center; }
    .avatar { width: 28px; height: 28px; border-radius: 50%; display: inline-grid; place-items: center; background: #1e4d6b; color: #f7f3ea; font: 700 0.72rem/1 "Avenir Next", "Segoe UI", sans-serif; }
    .badge { justify-self: start; background: #e7f0f6; color: #1e4d6b; border-radius: 999px; padding: 2px 8px; font: 650 0.75rem/1.4 "Avenir Next", "Segoe UI", sans-serif; }
    .legend { display: flex; gap: 12px; color: var(--muted); font-size: 0.82rem; }
    .legend i { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 4px; }
    .legend .todo { background: #c4a46a; }
    .legend .progress { background: #1e4d6b; }
    .legend .done { background: #1f4d3a; }
    .meta { color: var(--muted); font-size: 0.92rem; }
    .assigned { margin: 6px 0; font-family: "Avenir Next", "Segoe UI", sans-serif; font-weight: 650; }
    .stack { display: grid; gap: 8px; margin-top: 10px; }
    .stack form { display: grid; }
    .choices, .people { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; width: 100%; }
    .choices label, .person { display: flex; gap: 8px; align-items: center; background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 8px 10px; }
    .login-grid { display: grid; grid-template-columns: minmax(280px, 380px) 1fr; gap: 16px; align-items: start; }
    .account-group { margin-top: 14px; }
    .account-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .account-list li { display: grid; grid-template-columns: 110px 1fr auto; gap: 8px; align-items: center; }
    button.copy { background: #fff; color: var(--ink); border: 1px solid var(--line); text-align: left; }
    button.copy:hover { border-color: var(--green); }
    #copy-note { min-height: 1.2em; margin: 8px 0 0; }
    .task-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .task-list li { background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; }
    @media (max-width: 800px) {
      .board, .stats, .login-grid, .account-list li, .project-card { display: grid; grid-template-columns: 1fr; }
      header { display: block; }
      body.role-admin { background: var(--paper); }
      body.role-admin header { color: var(--ink); }
      body.role-admin header a, body.role-admin .role-label, body.role-admin button.secondary { color: var(--green); border-color: var(--green); }
    }
  </style>
</head>
<body class="role-${escapeHtml(role)}">
  <header>
    <h1>Task board</h1>
    ${account}
  </header>
  <main>${body}</main>
</body>
</html>`;
}

function renderMessage(message, user) {
  return layout({
    title: "Task board",
    user,
    body: `<section class="panel"><p>${escapeHtml(message)}</p></section>`,
  });
}

function copyButton(value, field) {
  return `<button type="button" class="copy" data-fill="${field}" data-copy="${escapeHtml(value)}">${escapeHtml(value)}</button>`;
}

function accountGroup(title, accounts) {
  const rows = accounts
    .map(
      (account) =>
        `<li><span>${escapeHtml(account.name)}</span>${copyButton(account.email, "email")}${copyButton(account.password, "password")}</li>`
    )
    .join("");
  return `<section class="account-group"><h3>${escapeHtml(title)}</h3><ul class="account-list">${rows}</ul></section>`;
}

function renderLogin({ accounts, error }) {
  const admins = accounts.filter((account) => account.role === Role.ADMIN);
  const managers = accounts.filter((account) => account.role === Role.MANAGER);
  const members = accounts.filter((account) => account.role === Role.MEMBER);
  return layout({
    title: "Log in",
    body: `
      ${error ? `<section class="panel error">${escapeHtml(error)}</section>` : ""}
      <div class="login-grid">
        <section class="panel">
          <h2>Log in</h2>
          <p class="meta">There is no sign-up. Click an email or a password to copy it and fill the box.</p>
          <form class="stack" method="post" action="/login">
            <label>Email <input name="email" type="email" autocomplete="username"></label>
            <label>Password <input name="password" type="password" autocomplete="current-password"></label>
            <button type="submit">Log in</button>
          </form>
          <p class="meta" id="copy-note" aria-live="polite"></p>
        </section>
        <section class="panel">
          <h2>Prepared accounts</h2>
          ${accountGroup("Admin", admins)}
          ${accountGroup("Managers", managers)}
          ${accountGroup("Members", members)}
        </section>
      </div>
      <script>
        const note = document.getElementById("copy-note");
        document.querySelectorAll("[data-copy]").forEach(function (button) {
          button.addEventListener("click", function () {
            const value = button.getAttribute("data-copy");
            const field = button.getAttribute("data-fill");
            const input = document.querySelector('input[name="' + field + '"]');
            if (input) {
              input.value = value;
              input.focus();
            }
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(value).catch(function () {});
            }
            note.textContent = field === "email" ? "Email copied" : "Password copied";
          });
        });
      </script>`,
  });
}

function initials(name) {
  const parts = String(name || "?")
    .split(" ")
    .filter(Boolean);
  if (!parts.length) {
    return "?";
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  const last = parts[parts.length - 1];
  const second = /^\d+$/.test(last) ? String(Number(last)) : last[0];
  return (parts[0][0] + second).toUpperCase();
}

function progressBar(counts = {}) {
  const total = COLUMNS.reduce((sum, status) => sum + (counts[status] || 0), 0);
  if (!total) {
    return `<div class="meter" aria-hidden="true"></div>`;
  }
  return `<div class="meter">${COLUMNS.map((status) => {
    const width = ((counts[status] || 0) / total) * 100;
    const tone = status === Status.TODO ? "todo" : status === Status.IN_PROGRESS ? "progress" : "done";
    return `<span class="seg ${tone}" style="width:${width}%"></span>`;
  }).join("")}</div>
    <p class="legend"><span><i class="todo"></i>To Do ${counts[Status.TODO] || 0}</span><span><i class="progress"></i>In Progress ${counts[Status.IN_PROGRESS] || 0}</span><span><i class="done"></i>Done ${counts[Status.DONE] || 0}</span></p>`;
}

function projectCards(projects, { canDelete }) {
  if (!projects.length) {
    return `<p class="meta">No projects yet.</p>`;
  }
  return `<div class="project-list">${projects
    .map((project) => {
      const team = project.teamNames && project.teamNames.length ? project.teamNames.join(", ") : "No members yet";
      const remove = canDelete
        ? `<form method="post" action="/projects/${encodeURIComponent(project.id)}/delete" onsubmit="return confirm('Delete this project?')">
            <button class="danger" type="submit">Delete</button>
          </form>`
        : "";
      return `<article class="project-card">
        <div>
          <h3><a href="/projects/${encodeURIComponent(project.id)}">${escapeHtml(project.name)}</a></h3>
          <p class="meta">Created by ${escapeHtml(project.creatorName || "Earlier project")} · ${escapeHtml(project.taskCount === 1 ? "1 task" : `${project.taskCount || 0} tasks`)}</p>
          ${progressBar(project.counts)}
          <p class="meta">${escapeHtml(team)}</p>
        </div>
        <div class="card-actions">
          <a class="open" href="/projects/${encodeURIComponent(project.id)}">Open</a>
          ${remove}
        </div>
      </article>`;
    })
    .join("")}</div>`;
}

function createForm(accountMembers, hint) {
  return `<section class="panel">
    <h2>Create a project</h2>
    <p class="meta">${hint}</p>
    <form method="post" action="/projects">
      <label>Project name <input name="name"></label>
      <div class="choices">
        ${accountMembers
          .map(
            (member) =>
              `<label><input type="checkbox" name="memberId" value="${escapeHtml(member.id)}"> ${escapeHtml(member.name)}</label>`
          )
          .join("")}
      </div>
      <button type="submit">Create project</button>
    </form>
  </section>`;
}

function renderHome({ user, projects, accountMembers, managers = [], myTasks, error, notice }) {
  const alerts = `${notice ? `<section class="panel notice">${escapeHtml(notice)}</section>` : ""}
      ${error ? `<section class="panel error">${escapeHtml(error)}</section>` : ""}`;
  if (user.role === Role.ADMIN) {
    return layout({
      title: "Admin dashboard",
      user,
      body: `
        <section class="hero admin">
          <p class="eyebrow">Admin</p>
          <h2>System dashboard</h2>
          <p>You can see every project, create one, and delete any of them. A deleted project disappears for the manager and the members.</p>
        </section>
        ${alerts}
        <section class="stats">
          <article class="stat"><strong>${projects.length}</strong><span>Projects</span></article>
          <article class="stat"><strong>${managers.length}</strong><span>Managers</span></article>
          <article class="stat"><strong>${accountMembers.length}</strong><span>Members</span></article>
        </section>
        <section class="panel">
          <h2>Every project</h2>
          ${projectCards(projects, { canDelete: true })}
        </section>
        <section class="panel">
          <h2>People</h2>
          <h3>Managers</h3>
          <div class="people">${managers.map((person) => `<span class="person">${escapeHtml(person.name)}</span>`).join("")}</div>
          <h3>Members</h3>
          <div class="people">${accountMembers.map((person) => `<span class="person">${escapeHtml(person.name)}</span>`).join("")}</div>
        </section>
        ${createForm(accountMembers, "Pick members from the prepared accounts. You can delete this project later, and any other project.")}`,
    });
  }
  if (user.role === Role.MANAGER) {
    return layout({
      title: "Manager",
      user,
      body: `
        <section class="hero manager">
          <p class="eyebrow">Manager</p>
          <h2>Your projects</h2>
          <p>Create a project and choose from the 15 members. You can delete only a project you created.</p>
        </section>
        ${alerts}
        ${createForm(accountMembers, "A member sees this project only after you add them. Deleting it removes the project and their tasks.")}
        <section class="panel">
          <h2>Projects I created</h2>
          ${projects.length ? projectCards(projects, { canDelete: true }) : `<p class="meta">No projects yet.</p>`}
        </section>`,
    });
  }
  const mine = myTasks.length
    ? `<ul class="task-list">${myTasks
        .map(
          (task) =>
            `<li><a href="/projects/${encodeURIComponent(task.projectId)}">${escapeHtml(task.title)}</a> <span class="meta">${escapeHtml(task.projectName)} · Due ${escapeHtml(task.dueDate)} · ${escapeHtml(task.status)}</span></li>`
        )
        .join("")}</ul>`
    : `<p class="meta">Nothing is assigned to you yet. You can still follow the other tasks below.</p>`;
  const boards = projects.length
    ? projects.map((project) => memberProjectBoard(project)).join("")
    : `<section class="panel"><p class="meta">You are not on a project yet.</p></section>`;
  return layout({
    title: "My work",
    user,
    body: `
      <section class="hero member">
        <p class="eyebrow">Member</p>
        <h2>Project progress</h2>
        <p>On every project you belong to, you see each task and whether it is To Do, In Progress, or Done.</p>
      </section>
      ${alerts}
      <section class="panel">
        <h2>Your tasks</h2>
        ${mine}
      </section>
      ${boards}
      <script>
        document.querySelectorAll("[data-filter]").forEach(function (group) {
          group.addEventListener("click", function (event) {
            const button = event.target.closest("button[data-status]");
            if (!button) return;
            const status = button.getAttribute("data-status");
            group.querySelectorAll("button[data-status]").forEach(function (item) {
              item.classList.toggle("on", item === button);
            });
            const board = group.parentElement.querySelector(".board");
            board.querySelectorAll(".column").forEach(function (column) {
              column.hidden = status !== "all" && column.getAttribute("data-status") !== status;
            });
          });
        });
      </script>`,
  });
}

function memberProjectBoard(project) {
  const board = project.board || {};
  const filters = ["all", ...COLUMNS]
    .map((status) => `<button type="button" class="filter${status === "all" ? " on" : ""}" data-status="${escapeHtml(status)}">${escapeHtml(status === "all" ? "All" : status)}</button>`)
    .join("");
  const columns = COLUMNS.map((status) => {
    const tasks = board[status] || [];
    const cards = tasks
      .map(
        (task) => `<a class="mini${task.mine ? " mine" : ""}" href="/projects/${encodeURIComponent(project.id)}">
          <strong>${escapeHtml(task.title)}</strong>
          <span class="who-line"><span class="avatar">${escapeHtml(initials(task.assigneeName))}</span>${escapeHtml(task.assigneeName)}</span>
          <span class="meta">Due ${escapeHtml(task.dueDate)}</span>
          ${task.mine ? `<span class="badge">Yours</span>` : ""}
        </a>`
      )
      .join("");
    return `<section class="column" data-status="${escapeHtml(status)}"><h3>${escapeHtml(status)} <span class="count">${tasks.length}</span></h3>${cards || `<p class="meta">None</p>`}</section>`;
  }).join("");
  return `<section class="panel">
    <h2><a href="/projects/${encodeURIComponent(project.id)}">${escapeHtml(project.name)}</a></h2>
    ${progressBar(project.counts)}
    <div class="filters" data-filter>${filters}</div>
    <div class="board">${columns}</div>
  </section>`;
}

function memberName(members, memberId) {
  const member = members.find((person) => person.id === memberId || person.userId === memberId);
  return member ? member.name : "";
}

function authorName(members, authorId, user) {
  const name = memberName(members, authorId);
  if (name) {
    return name;
  }
  if (user && user.id === authorId) {
    return user.name;
  }
  return "Project member";
}

function assignedLabel(members, memberId) {
  const name = memberName(members, memberId);
  return name ? `Assigned to ${name}` : "Not assigned yet";
}

function manages(actor) {
  return Boolean(actor && (actor.role === Role.MANAGER || actor.role === Role.ADMIN));
}

function ownsProject(actor, project) {
  if (!manages(actor)) {
    return false;
  }
  if (actor.role === Role.ADMIN) {
    return true;
  }
  if (project.createdById) {
    return actor.userId === project.createdById;
  }
  return actor.role === Role.MANAGER;
}

function renderTask(task, { projectId, members, actor, user }) {
  const comments = (task.comments || [])
    .map(
      (comment) =>
        `<li><strong>${escapeHtml(authorName(members, comment.authorId, user))}</strong> ${escapeHtml(comment.text)} <span class="meta">${escapeHtml(comment.createdAt)}</span></li>`
    )
    .join("");
  const people = members
    .filter((member) => member.role === Role.MEMBER)
    .map((member) => `<option value="${escapeHtml(member.id)}">${escapeHtml(member.name)}</option>`)
    .join("");
  const assignForm =
    manages(actor) && !task.assigneeId && people
      ? `<form method="post" action="/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(task.id)}/assign">
          <label>Assign to <select name="assigneeId">${people}</select></label>
          <button type="submit">Assign</button>
        </form>`
      : "";
  const actions = actor
    ? `<div class="stack">
        ${assignForm}
        ${statusForm(task, { projectId, actor })}
        <form method="post" action="/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(task.id)}/comments">
          <label>Comment <textarea name="text"></textarea></label>
          <button type="submit">Add comment</button>
        </form>
        ${deleteForm(task, { projectId, actor })}
      </div>`
    : "";

  const mine = actor && actor.id === task.assigneeId;
  return `<article class="card${mine ? " mine" : ""}">
    <h3>${escapeHtml(task.title)}</h3>
    <p class="meta">Due ${escapeHtml(task.dueDate)}</p>
    <p class="assigned">${escapeHtml(assignedLabel(members, task.assigneeId))}</p>
    <p class="status">Now: ${escapeHtml(task.status || "To Do")}</p>
    ${comments ? `<ul>${comments}</ul>` : `<p class="meta">No comments yet.</p>`}
    ${actions}
  </article>`;
}

function deleteForm(task, { projectId, actor }) {
  if (!manages(actor)) {
    return "";
  }
  return `<form method="post" action="/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(task.id)}/delete" onsubmit="return confirm('Delete this task?')">
          <button class="danger" type="submit">Delete task</button>
        </form>`;
}

function statusForm(task, { projectId, actor }) {
  const currentIndex = COLUMNS.indexOf(task.status);
  const nextStatus = currentIndex >= 0 ? COLUMNS[currentIndex + 1] : null;
  if (!actor || actor.id !== task.assigneeId || !nextStatus) {
    return "";
  }
  return `<form method="post" action="/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(task.id)}/status">
          <input type="hidden" name="nextStatus" value="${escapeHtml(nextStatus)}">
          <button type="submit">Move to ${escapeHtml(nextStatus)}</button>
        </form>`;
}

function renderProject({ user, project, members, board, actor, error, notice }) {
  const columns = COLUMNS.map((status) => {
    const tasks = board[status] || [];
    const cards = tasks
      .map((task) => renderTask(task, { projectId: project.id, members, actor, user }))
      .join("");
    return `<section class="column" data-status="${escapeHtml(status)}"><h2>${escapeHtml(status)} <span class="count">${tasks.length}</span></h2>${cards || `<p class="meta">None</p>`}</section>`;
  }).join("");
  const team = members.map((member) => `${member.name} (${member.role})`).join(", ");
  const addTask = manages(actor)
    ? `<section class="panel">
        <h2>Add a task</h2>
        <form method="post" action="/projects/${encodeURIComponent(project.id)}/tasks">
          <label>Title <input name="title"></label>
          <label>Due date <input name="dueDate" type="date" min="${escapeHtml(calendarToday())}"></label>
          <button type="submit">Add task</button>
        </form>
      </section>`
    : "";
  const deleteProject = ownsProject(actor, project)
    ? `<form method="post" action="/projects/${encodeURIComponent(project.id)}/delete" onsubmit="return confirm('Delete this project?')">
          <button class="danger" type="submit">Delete project</button>
        </form>`
    : "";

  const heroClass = user.role === Role.ADMIN ? "admin" : user.role === Role.MANAGER ? "manager" : "member";
  return layout({
    title: project.name,
    user,
    body: `
      <section class="hero ${heroClass}">
        <p class="eyebrow">${escapeHtml(user.role)}</p>
        <h2>${escapeHtml(project.name)}</h2>
        <p>${escapeHtml(team)}</p>
        ${deleteProject}
      </section>
      ${notice ? `<section class="panel notice">${escapeHtml(notice)}</section>` : ""}
      ${error ? `<section class="panel error">${escapeHtml(error)}</section>` : ""}
      ${addTask}
      ${manages(actor) ? "" : `<p class="meta">You see every task on this project. You can move only a task assigned to you.</p>`}
      <section class="board">${columns}</section>`,
  });
}

module.exports = { renderHome, renderLogin, renderProject, renderMessage };
