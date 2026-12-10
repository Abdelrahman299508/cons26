"use strict";

const rules = require("../domain/rules");
const { makeLoadActor, actorMissing } = require("./actor");

function makeAddComment({ members, tasks, comments, users }) {
  const loadActor = makeLoadActor({ members, users });
  return async function addComment({ actorId, userId, taskId, text, time }) {
    const task = await tasks.findById(taskId);
    if (!task) {
      return { ok: false, error: "Task not found" };
    }

    const author = await loadActor({ actorId, userId, projectId: task.projectId });
    if (!author) {
      return actorMissing(userId);
    }

    const result = rules.addComment({ task, author, text, time });
    if (!result.ok) {
      return result;
    }

    await comments.insert(result.value);
    const stored = await comments.findByTaskId(task.id);
    return {
      ok: true,
      value: {
        comment: result.value,
        comments: rules.commentsInCreationOrder(stored),
      },
    };
  };
}

module.exports = { makeAddComment };
