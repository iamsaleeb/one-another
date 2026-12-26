# Categories are a code registry; Category details live in typed JSON, rules live in columns

Every Category (Bible Study, Camp, Christmas Carols…) is an entry in a registry in code, `domains/events/categories`. An Event stores its Category's stable id (`CAMP`), never its label. An entry owns everything particular to that Category: its label and colours, the registration rules it imposes, the Season it may be created in, and the schema for its Category details: extra fields only that Category has, such as a camp's agenda. Category details are stored in one JSONB column, `events.category_details`, as `{ v, ...fields }`, parsed strictly on write and leniently (logged, never silently defaulted) on read. Anything the app enforces or queries, such as capacity, partial attendance or the days an Attendee chose, is a real column shared by every Category, which a Category can only switch on or off.

New Categories are written by developers, often for one time of year (Christmas Carols). A Season is a recurring period, checked on the server (since ADR 0007 one of the Coptic year, open for choosing 4 weeks early): outside it the Category can't be chosen or published, and its filter is hidden, but its Events still show and can still be edited. A Category is never removed from the registry while Events use it; retiring one only closes it to new Events.

## Considered Options

- **A separate "kind" alongside Category**: lets behaviour and the display label vary independently, but gives organisers two pickers for one idea. The glossary already defines Category as the kind of Event.
- **Admin-defined Category types in the database** (field definitions rendered by a generic form): no deploy needed, but no bespoke UI (a carol route, an agenda), no type safety, and a form-builder to maintain. Rejected because developers, not admins, create Categories.
- **Rules kept in the JSON blob** (the previous design): no migrations per field, but a malformed blob fell back to `capacity: null`, meaning unlimited, and registration rules lived in two places. Rules went to columns so they're enforced and checked by the database.
- **A Postgres enum for the Category id**: checked by the database, but every new or retired seasonal Category would need an enum migration. The registry validates ids instead.
