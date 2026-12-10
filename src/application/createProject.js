"use strict";

const { Role } = require("../domain/model");
const rules = require("../domain/rules");

function makeCreateProject({ projects, members, users }) {
  return async function createProject(input) {
    if (input.userId) {
      return createFromAccount(input);
    }
    return save(rules.createProject({ name: input.name, members: input.members }));
  };

  async function createFromAccount({ userId, name, memberIds }) {
    const user = users ? await users.findById(userId) : null;
    if (!user || (user.role !== Role.MANAGER && user.role !== Role.ADMIN)) {
      return { ok: false, error: "Only a manager can create a project" };
    }
    const unique = [...new Set((Array.isArray(memberIds) ? memberIds : []).filter(Boolean))];
    if (unique.length === 0) {
      return { ok: false, error: "Pick at least one member" };
    }
    const selected = [];
    for (const id of unique) {
      const person = await users.findById(id);
      if (!person || person.role !== Role.MEMBER) {
        return { ok: false, error: "Pick members from the prepared member accounts" };
      }
      selected.push(person);
    }
    return save(rules.createProject({
      name,
      createdById: user.id,
      members: [
        { name: user.name, role: Role.MANAGER, userId: user.id },
        ...selected.map((person) => ({ name: person.name, role: Role.MEMBER, userId: person.id })),
      ],
    }));
  }

  async function save(result) {
    if (!result.ok) {
      return result;
    }
    await projects.insert(result.value.project);
    for (const member of result.value.members) {
      await members.insert(member);
    }
    return result;
  }
}

module.exports = { makeCreateProject };
