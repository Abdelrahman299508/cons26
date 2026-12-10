"use strict";

const { verifyPassword } = require("./passwords");

function toPublic(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function makeLogin({ users }) {
  return async function login({ email, password }) {
    const normalized = String(email || "").trim().toLowerCase();
    const user = users ? await users.findByEmail(normalized) : null;
    if (!user || !verifyPassword(String(password || ""), user.passwordHash)) {
      return { ok: false, error: "Email or password is wrong" };
    }
    return { ok: true, value: toPublic(user) };
  };
}

function makeCurrentUser({ users }) {
  return async function currentUser(userId) {
    if (!users || !userId) {
      return { ok: false, error: "Please log in" };
    }
    const user = await users.findById(userId);
    if (!user) {
      return { ok: false, error: "Please log in" };
    }
    return { ok: true, value: toPublic(user) };
  };
}

module.exports = { makeLogin, makeCurrentUser, toPublic };
