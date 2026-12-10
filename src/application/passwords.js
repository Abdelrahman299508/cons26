"use strict";

const crypto = require("crypto");

const SCRYPT = { N: 1024, r: 8, p: 1, maxmem: 16 * 1024 * 1024 };

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), salt, 32, SCRYPT).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (typeof stored !== "string" || !stored.includes(":")) {
    return false;
  }
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) {
    return false;
  }
  const next = crypto.scryptSync(String(password), salt, 32, SCRYPT);
  const left = Buffer.from(hash, "hex");
  if (left.length !== next.length) {
    return false;
  }
  return crypto.timingSafeEqual(left, next);
}

module.exports = { hashPassword, verifyPassword };
