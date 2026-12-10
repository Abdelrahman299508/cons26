"use strict";

const { Role, Status } = require("../domain/model");
const rules = require("../domain/rules");
const { toPublic } = require("./login");

function makeListHome({ users, projects, members, tasks }) {
  return async function listHome({ userId }) {
    const user = users ? await users.findById(userId) : null;
    if (!user) {
      return { ok: false, error: "Please log in" };
    }

    let projectList = [];
    let myTasks = [];
    const memberships = user.role === Role.MEMBER ? await members.findByUserId(user.id) : [];
    if (user.role === Role.ADMIN) {
      projectList = await projects.findAll();
    } else if (user.role === Role.MANAGER) {
      projectList = await projects.findByCreatedById(user.id);
    } else {
      const all = await projects.findAll();
      const ids = new Set(memberships.map((row) => row.projectId));
      projectList = all.filter((project) => ids.has(project.id));
      for (const membership of memberships) {
        const project = projectList.find((item) => item.id === membership.projectId);
        if (!project) {
          continue;
        }
        const stored = await tasks.findByAssigneeId(membership.id);
        for (const task of rules.listMyTasks(stored, membership.id)) {
          if (task.projectId !== project.id) {
            continue;
          }
          myTasks.push({ ...task, projectName: project.name });
        }
      }
      myTasks.sort((left, right) => left.dueDate.localeCompare(right.dueDate));
    }

    const described = [];
    for (const project of projectList) {
      const team = await members.findByProjectId(project.id);
      const storedTasks = await tasks.findByProjectId(project.id);
      const creator = project.createdById ? await users.findById(project.createdById) : null;
      const membership = memberships.find((row) => row.projectId === project.id);
      const grouped = rules.groupTasksByStatus(storedTasks);
      const counts = {
        [Status.TODO]: grouped[Status.TODO].length,
        [Status.IN_PROGRESS]: grouped[Status.IN_PROGRESS].length,
        [Status.DONE]: grouped[Status.DONE].length,
      };
      const board = membership
        ? {
            [Status.TODO]: describeTasks(grouped[Status.TODO], team, membership),
            [Status.IN_PROGRESS]: describeTasks(grouped[Status.IN_PROGRESS], team, membership),
            [Status.DONE]: describeTasks(grouped[Status.DONE], team, membership),
          }
        : null;
      described.push({
        ...project,
        creatorName: creator ? creator.name : "Earlier project",
        teamNames: team.filter((person) => person.role === Role.MEMBER).map((person) => person.name),
        taskCount: storedTasks.length,
        counts,
        board,
      });
    }

    const accountMembers = user.role === Role.MEMBER ? [] : await users.findByRole(Role.MEMBER);
    const managers = user.role === Role.ADMIN ? await users.findByRole(Role.MANAGER) : [];
    return {
      ok: true,
      value: {
        user: toPublic(user),
        projects: described,
        accountMembers: accountMembers.map(toPublic),
        managers: managers.map(toPublic),
        myTasks,
      },
    };
  };
}

function describeTasks(tasks, team, membership) {
  return tasks
    .slice()
    .sort((left, right) => left.dueDate.localeCompare(right.dueDate))
    .map((task) => {
      const assignee = team.find((person) => person.id === task.assigneeId);
      return {
        id: task.id,
        title: task.title,
        dueDate: task.dueDate,
        status: task.status,
        assigneeName: assignee ? assignee.name : "Not assigned yet",
        mine: Boolean(membership && task.assigneeId === membership.id),
      };
    });
}

module.exports = { makeListHome };
