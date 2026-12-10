# Task board

Small-team task and project management beta. There is no sign-up. The site opens on the login page, and the nineteen accounts below are created the first time the app starts.

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@taskboard.test | Admin123 |
| Manager | manager1@taskboard.test, manager2@taskboard.test, manager3@taskboard.test | Manager123 |
| Member | member01@taskboard.test through member15@taskboard.test | Member123 |

An admin can open and change every project. A manager can create a project, choose from those fifteen members, and delete only a project that manager created. A member sees the projects they were added to and the tasks assigned to them. Only the assigned member moves a task from To Do to In Progress to Done.

## Run

1. Copy `.env.example` to `.env`.
2. Set `MONGODB_URI` to your MongoDB connection string. `MONGODB_DB` is `taskboard`.
3. Install and start:

```bash
npm install
npm start
```

4. Open http://localhost:3000.

`npm test` runs the unit tests and one end-to-end test. The domain tests do not use a database or a screen. The end-to-end test drives the real pages with an in-memory shelf, so it does not need MongoDB.

Do not commit `.env`. Only `src/persistence` reads it.

## Folders

The application is four layers. `src/main.js` connects MongoDB, passes the repositories into the application, and starts the server.

- `src/interface` draws the pages and receives the forms.
- `src/application` is the imperative code. A service loads the records, calls one domain rule, and saves only when that rule accepts the change. `src/application/changeStatus.js` is one example.
- `src/domain` holds the rules and the repository interfaces. It does not import MongoDB, the pages, or `.env`.
- `src/persistence` implements the repositories with MongoDB. A declarative query is the member task list in `src/persistence/repositories.js`: `find({ assigneeId }).sort({ dueDate: 1 })`.

## Design

- Single responsibility: each application file does one action, such as adding a task or changing a status.
- Repository interfaces: `src/domain/repositories.js` says what can be stored. The persistence classes implement those interfaces.
- Dependency direction: the interface calls the application, the application calls the domain, and persistence implements the domain interfaces. The domain does not depend on the database or the screens.

## Design patterns

Two patterns are used.

**Repository.** `src/domain/repositories.js` describes the shelves: find a project, save a task, list comments. Those classes do not talk to MongoDB. `src/persistence/repositories.js` is the real shelf. The application calls `tasks.findById` and does not know whether the shelf is MongoDB or the in-memory shelf used by the tests. That keeps the rules testable without a database.

**Factory.** `makeChangeStatus` in `src/application/changeStatus.js` builds the status helper and puts the people shelf and the task shelf in its hands. `createApplication` in `src/application/index.js` calls every `make...` function once at startup. The page later calls the finished helper. It does not build the helper and it does not choose the database. The tests call the same factories with a fake shelf.

## Tests and user stories

The tests were written against the rules first: each test names the behavior, and the code is accepted only when that test passes. `npm test` runs three layers.

| User story | Test |
| --- | --- |
| A manager creates a project for the team | `a manager can create a project whose members belong to that project` |
| A manager adds a task with a title and a due date | `an empty task title is rejected` and `a due date in the past is rejected` |
| A manager assigns the task to someone on that project | `a task can be assigned only to a member of its project` |
| The assigned person moves the status one step | `the assigned member can move a task from To Do to In Progress` and `a skipped or backward status change is rejected` |
| Anyone on the project adds a comment, kept in order | `a comment keeps its author, text, and time` and `comments are ordered by the time they were created` |
| The manager sees every task grouped by status | `the board groups tasks by status` |
| A member sees only their own tasks, earliest due date first | `my tasks lists only that member's tasks, earliest due date first` |
| The same path works through the pages | `a manager and a member can finish one task through the pages` in `tests/e2e/happy-path.test.js` |
