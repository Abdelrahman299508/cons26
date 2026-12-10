"use strict";

const rules = require("../domain/rules");
const { makeLoadActor, actorMissing } = require("./actor");

function makeAssignTask({ members, tasks, users }) {
  const loadActor = makeLoadActor({ members, users });
  return async function assignTask({ actorId, userId, taskId, assigneeId }) {
    const task = await tasks.findById(taskId);
    if (!task) {
      return { ok: false, error: "Task not found" };
    }

    const actor = await loadActor({ actorId, userId, projectId: task.projectId });
    if (!actor) {
      return actorMissing(userId);
    }

    const assignee = await members.findById(assigneeId);
    if (!assignee) {
      return { ok: false, error: "Assignee not found" };
    }

    const result = rules.assignTask({ task, actor, assignee });
    if (!result.ok) {
      return result;
    }

    await tasks.update(result.value);
    return { ok: true, value: await tasks.findById(task.id) };
  };
}

module.exports = { makeAssignTask };
