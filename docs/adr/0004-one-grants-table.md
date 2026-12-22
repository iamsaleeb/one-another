# One table for Grants; what a role allows stays in code

Every Grant is a row in `grants`: a user, a role, and exactly one of `church_id`, `organiser_id`, `series_id` or `event_id`, each a real foreign key, so a Grant goes when its resource does. This replaces a table per level (`church_memberships`, `organiser_memberships`, `series_staff_assignments`, `event_staff_assignments`), which had the same columns four times over and made every read and write of a Grant a four-way switch. Platform roles stay in `platform_role_assignments`, because they are not on any resource.

All roles are one enum, `GrantRole`, and each role's name starts with the kind of resource it is for. That is a rule, not a style: each level's role type is derived from it, which is how the compiler finds every place a new role must be handled. It is why the Church roles are `CHURCH_EVENT_MANAGER` and `CHURCH_EVENT_CREATOR`; the first used to share the name `EVENT_MANAGER` with a different Event role.

`domains/roles/lib/roles.ts` is the one place that knows the kinds of resource, their columns and their roles. What a role allows is not in the database: it is in `domains/roles/lib/ability.ts`, so it is typed, reviewed and tested like other code.

## Growing it

- **A new Capability**: add an `Action` and give it to roles in `ability.ts`. No migration.
- **A new role**: add it to `GrantRole`, its level in `ROLES`, `ROLE_LABELS` and its level's rules in `ability.ts`. The migration adds one enum value. Each step left out fails to compile, or fails `roles.test.ts`.
- **A new kind of resource**: add it to `ResourceType`, a nullable foreign key to `grants` and `access_requests` with their unique keys, and its column to `RESOURCE_COLUMN` and its unique keys to `GRANT_KEY` and `REQUEST_KEY`. Then follow the compiler: every `Record<ResourceType, …>` and switch on it (its roles, Helper role, Helper Capability, page path, how it is loaded) fails until the new kind is in it. Keys, filters and reviewer lookups read `RESOURCE_COLUMN`, so they need nothing more. Its rules then say how its Grants cascade.

## What the database does not check

That exactly one id is set, and that the role fits it. Prisma's schema can't declare a CHECK constraint, and migrations here are Prisma's own output with nothing added by hand. Instead every Grant row, in the app and the seeds, is built by `grantRow`, which sets one column and refuses a role that is not for that resource. A bad row written around it gives no access to anything else: its rules look for its id among the wrong kind of resource and match nothing. If something other than this code ever writes Grants, add the CHECK constraints in a migration.

An Access request does not store the role it asks for. It always asks for its resource's Helper role (`REQUESTED_ROLE`), so the role is derived. If requests ever let the requester choose a role, add a `GrantRole` column then.

## Considered Options

- **`resource_type` + `resource_id`, with no foreign keys**: a new kind of resource needs no column, but Postgres can't cascade a delete or refuse an id that doesn't exist, and Prisma can't join through it. A new kind of resource already needs its own table, rules and pages, so the column is the small part. Worth another look at many more kinds than four.
- **`roles` and `role_permissions` tables**: needed if Churches define their own roles. Nobody has asked for that, and until then it moves the rules out of type checking and review.
- **A table per level**: the database checks each level's roles, but each new level repeats the table, its enum, its query and its branches.
- **CHECK constraints added by hand to the migration**: the database would refuse a bad row from anywhere, but the migrations would stop being Prisma's own output, and a future squash could silently drop them.
