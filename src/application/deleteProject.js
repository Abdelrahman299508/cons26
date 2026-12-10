"use strict";

const rules = require("../domain/rules");
const { makeLoadActor, actorMissing } = require("./actor");

function makeDeleteProject({ projects, members, tasks, comments, users }) {
  const loadActor = makeLoadActor({ members, users });
  return async function deleteProject({ actorId, userId, projectId }) {
    const project = await projects.findById(projectId);
    if (!project) {
      return { ok: false, error: "Project not found" };
    }

    const actor = await loadActor({ actorId, userId, projectId });
    if (!actor) {
      return actorMissing(userId);
    }

    const result = rules.deleteProject({ project, actor });
    if (!result.ok) {
      return result;
    }

    const projectTasks = await tasks.findByProjectId(project.id);
    for (const task of projectTasks) {
      await comments.deleteByTaskId(task.id);
    }
    await tasks.deleteByProjectId(project.id);
    await members.deleteByProjectId(project.id);
    await projects.deleteById(project.id);
    return { ok: true, value: project };
  };
}

module.exports = { makeDeleteProject };
