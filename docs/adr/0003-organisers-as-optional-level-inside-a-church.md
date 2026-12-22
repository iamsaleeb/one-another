# Organisers are an optional level inside a Church, not a second kind of owner

Bigger Churches run Events through groups such as Youth or Young Adults, each with its own leaders; small Churches run everything themselves. An Organiser is a group inside exactly one Church. Every Event and Series keeps its required `church_id` (its Owning Church) and gains a nullable `organiser_id`, which must name an Organiser of that same Church; null means the Church hosts it directly. A Series' sessions always have the Series' Organiser. The free-text `host` column is dropped: "Hosted by" is derived from the Organiser, or the Church when there is none.

Organisers add a Grant level, so the Role cascade becomes Church → Organiser → Series → Event, with Organiser roles mirroring the Church ones (now `ORGANISER_ADMIN` and `ORGANISER_TEAM` in one `grant_role` enum; see [ADR 0004](0004-one-grants-table.md)). This is the point of the feature: a youth leader can run the youth's Events without any Grant on the whole Church. The reverse does not hold: hosting directly as the Church needs a Church Grant, so an Organiser's Helpers can't post as the Church. An Event's Organiser is fixed once it is published, by the same rule as its Owning Church, so a published Event's Grants never shift under it. Deleting an Organiser hands its Events and Series back to the Church and removes its Grants in one transaction; published Events are never deleted.

## Considered Options

- **A polymorphic owner** (an Event belongs to a Church _or_ an Organiser): models "hosted by" directly, but every query, index and CASL rule that filters by Church would need to handle two owner types, and "every Event in this Church" would become a join. Keeping `church_id` required leaves every existing Church query unchanged.
- **Keeping `host` as free text beside the Organiser**: no migration, but two sources for who hosts an Event, which drift apart. The app isn't live, so the column is dropped without a backfill.
- **Organisers spanning several Churches** (an inter-church youth network): real, but it breaks "an Organiser belongs to its Owning Church" and the Role cascade. Left for a separate feature if it's ever asked for.
- **Co-hosting** (several Organisers per Event): would leave it unclear whose Helpers may edit the Event. One Organiser at most; a co-host can be named in the description.
- **No new Grant level** (Organisers as labels only, access still per Church or Series): simpler, but then a youth leader needs a Church Grant, and that is the access bigger Churches don't want to hand out.
