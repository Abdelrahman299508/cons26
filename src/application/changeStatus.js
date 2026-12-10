"use strict";

const rules = require("../domain/rules");
const { makeLoadActor, actorMissing } = require("./actor");

function makeChangeStatus({ members, tasks, users }) {
  const loadActor = makeLoadActor({ members, users });
  return async function changeStatus({ actorId, userId, taskId, nextStatus }) {
    const task = await tasks.findById(taskId);
    if (!task) {
      return { ok: false, error: "Task not found" };
    }

    const actor = await loadActor({ actorId, userId, projectId: task.projectId });
    if (!actor) {
      return actorMissing(userId);
    }

    const result = rules.changeStatus({ task, actor, nextStatus });
    if (!result.ok) {
      return result;
    }

    await tasks.update(result.value);
    return { ok: true, value: await tasks.findById(task.id) };
  };
}

module.exports = { makeChangeStatus };
