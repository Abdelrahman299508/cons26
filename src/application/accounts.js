"use strict";

const { Role } = require("../domain/model");

function demoAccounts() {
  const accounts = [
    { name: "Admin", email: "admin@taskboard.test", role: Role.ADMIN, password: "Admin123" },
  ];
  for (let index = 1; index <= 3; index += 1) {
    accounts.push({
      name: `Manager ${index}`,
      email: `manager${index}@taskboard.test`,
      role: Role.MANAGER,
      password: "Manager123",
    });
  }
  for (let index = 1; index <= 15; index += 1) {
    const number = String(index).padStart(2, "0");
    accounts.push({
      name: `Member ${number}`,
      email: `member${number}@taskboard.test`,
      role: Role.MEMBER,
      password: "Member123",
    });
  }
  return accounts;
}

module.exports = { demoAccounts };
