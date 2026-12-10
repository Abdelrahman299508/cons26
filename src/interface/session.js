"use strict";

const crypto = require("crypto");

const SECRET = "taskboard-course-session";

function sign(userId) {
  return crypto.createHmac("sha256", SECRET).update(userId).digest("hex");
}

function sessionCookie(userId) {
  const token = `${userId}.${sign(userId)}`;
  return `taskboard=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=43200`;
}

function clearCookie() {
  return "taskboard=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax";
}

function readUserId(cookieHeader) {
  const header = cookieHeader || "";
  const parts = header.split(";").map((part) => part.trim());
  const hit = parts.find((part) => part.startsWith("taskboard="));
  if (!hit) {
    return null;
  }
  const token = decodeURIComponent(hit.slice("taskboard=".length));
  const dot = token.indexOf(".");
  if (dot <= 0) {
    return null;
  }
  const userId = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = sign(userId);
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
    return null;
  }
  return userId;
}

module.exports = { sessionCookie, clearCookie, readUserId };
