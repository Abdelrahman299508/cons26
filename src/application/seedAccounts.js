"use strict";

const crypto = require("crypto");
const { demoAccounts } = require("./accounts");
const { hashPassword } = require("./passwords");

async function seedAccounts({ users }) {
  if (!users || (await users.count()) > 0) {
    return;
  }
  for (const account of demoAccounts()) {
    await users.insert({
      id: crypto.randomUUID(),
      name: account.name,
      email: account.email,
      passwordHash: hashPassword(account.password),
      role: account.role,
    });
  }
}

module.exports = { seedAccounts };
