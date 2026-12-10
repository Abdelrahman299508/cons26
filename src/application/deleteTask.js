"use strict";

const rules = require("../domain/rules");
const { makeLoadActor, actorMissing } = require("./actor");

function makeDeleteTask({ members, tasks, comments, users }) {
  const loadActor = makeLoadActor({ members, users });
  return async function deleteTask({ actorId, userId, taskId }) {
    const task = await tasks.findById(taskId);
    if (!task) {
      return { ok: false, error: "Task not found" };
    }

    const actor = await loadActor({ actorId, userId, projectId: task.projectId });
    if (!actor) {
      return actorMissing(userId);
    }

    const result = rules.deleteTask({ task, actor });
    if (!result.ok) {
      return result;
    }

    await comments.deleteByTaskId(task.id);
    await tasks.deleteById(task.id);
    return { ok: true, value: task };
  };
}

module.exports = { makeDeleteTask };
