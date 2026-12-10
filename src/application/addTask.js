"use strict";

const rules = require("../domain/rules");
const { makeLoadActor, actorMissing } = require("./actor");

function makeAddTask({ members, tasks, users }) {
  const loadActor = makeLoadActor({ members, users });
  return async function addTask({ actorId, userId, title, dueDate, projectId }) {
    const actor = await loadActor({ actorId, userId, projectId });
    if (!actor) {
      return actorMissing(userId);
    }

    const result = rules.addTask({ actor, title, dueDate, projectId });
    if (!result.ok) {
      return result;
    }

    await tasks.insert(result.value);
    return { ok: true, value: await tasks.findById(result.value.id) };
  };
}

module.exports = { makeAddTask };
