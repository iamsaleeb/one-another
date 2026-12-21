# One table for Grants; what a role allows stays in code

Every Grant is a row in `grants`: a user, a role, and exactly one of `church_id`, `organiser_id`, `series_id` or `event_id`. This replaces a table per level (`church_memberships`, `organiser_memberships`, `series_staff_assignments`, `event_staff_assignments`), which had the same columns four times over and made every read and write of a Grant a four-way switch. Platform roles stay in `platform_role_assignments`, because they are not on any resource.

All roles are one enum, `GrantRole`, and each role's name starts with the kind of resource it is for. That is a rule, not a style: each level's role type is derived from it, and code reads a Grant's level from its role. It is why the Church roles are `CHURCH_EVENT_MANAGER` and `CHURCH_EVENT_CREATOR`; the first used to share the name `EVENT_MANAGER` with a different Event role.

What a role allows is not in the database. It is in `domains/roles/lib/ability.ts`, so it is typed, reviewed and tested like other code. To grow it:

- **A new Capability**: add an `Action` and give it to roles in `ability.ts`. No migration.
- **A new role**: add it to `GrantRole`, `ROLES` and its level's rules. The migration only adds the enum value.
- **A new kind of resource**: add a nullable foreign key to `grants` and `access_requests`, and its roles and rules.

The database does not check that exactly one id is set, or that the role fits it. Prisma's schema can't declare a CHECK constraint, and migrations here are Prisma's own output with nothing added by hand, so the two can't drift apart. `domains/roles/access.ts` is the only code that writes Grants, and it refuses a role that is not for that resource. A bad row written around it gives no access to anything else: its rules look for its id among the wrong kind of resource and match nothing. If something other than the app ever writes Grants, add the CHECK constraints in a migration.

## Considered Options

- **`resource_type` + `resource_id`, with no foreign keys**: a new kind of resource needs no column, but Postgres can't cascade a delete or refuse an id that doesn't exist, and Prisma can't join through it. A new kind of resource already needs its own table, rules and pages, so the column is the small part. Worth another look at many more kinds than four.
- **`roles` and `role_permissions` tables**: needed if Churches define their own roles. Nobody has asked for that, and until then it moves the rules out of type checking and review.
- **A table per level**: the database checks each level's roles, but each new level repeats the table, its enum, its query and its branches.
