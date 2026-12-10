"use strict";

const { Role } = require("../domain/model");

function makeLoadActor({ users, members }) {
  return async function loadActor({ actorId, userId, projectId }) {
    if (!userId) {
      if (!actorId || !members) {
        return null;
      }
      return members.findById(actorId);
    }
    if (!users) {
      return null;
    }
    const user = await users.findById(userId);
    if (!user) {
      return null;
    }
    if (user.role === Role.ADMIN) {
      return {
        id: user.id,
        userId: user.id,
        role: Role.ADMIN,
        name: user.name,
        projectId: projectId || null,
      };
    }
    if (!projectId || !members || !members.findByUserId) {
      return null;
    }
    const rows = await members.findByUserId(user.id);
    return rows.find((row) => row.projectId === projectId) || null;
  };
}

function actorMissing(userId) {
  return { ok: false, error: userId ? "You are not on this project" : "Member not found" };
}

module.exports = { makeLoadActor, actorMissing };
