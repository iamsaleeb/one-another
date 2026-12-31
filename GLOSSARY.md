# 1Another

Churches publish Events and Series, either directly or through their Organisers; members follow, attend and help run them. This glossary covers the language of who may do what, and of what happens when an Event changes.

## Events

**Event lifecycle**:
Every change to an Event's state, and everything that must follow from it: reminders, Series-follower notices, the Creator Grant, and which pages go stale. An Attendee joining or leaving is such a change. A change and its consequences commit together or not at all.
_Avoid_: publish side effects, event hooks

**Owning Church**:
The Church an Event or Series belongs to; every one has exactly one. A Series' Owning Church is fixed when it is created. An Event's is fixed once it is first published: a draft may still change Church, which needs the Capability to create an Event there and gives the mover the Creator Grant as if they had created it there. Whether an Event is a session of a Series, and of which, is fixed when it is created.
_Avoid_: placement, moving an Event

**Organiser**:
A group inside one Church that runs its own Events and Series, such as a Church's Youth or Young Adults. It has a name (unique within its Church), a description and a photo, and a public page; it cannot be followed. An Event or Series has at most one Organiser, which must belong to its Owning Church; without one, the Church hosts it directly, as small Churches always do. A Series' Organiser is fixed when it is created, and its sessions always have the Series' Organiser. An Event's Organiser follows the Owning Church's rule: a draft may change it, or drop it to be hosted by the Church, which needs the Capability to create an Event there; once published it is fixed. Only a Church admin creates or deletes an Organiser. Deleting one hands its Events and Series back to the Church and removes its Grants, together; no Event is deleted.
_Avoid_: ministry, team, group, host

**Hosted by**:
Who an Event or Series is shown as coming from: its Organiser, or its Owning Church when it has none. Shown as "{Organiser} · {Church}". Never typed in by hand.
_Avoid_: host (as a free-text field)

**Category**:
The kind of Event, such as Bible Study or Camp. Each is defined in code (`domains/events/categories`); an Event or Series stores only its Category's id, such as `CAMP`. A Category may switch on registration rules (always taking registrations, letting Attendees choose their days), have Category details, and have a Season. Fixed once the Event is first published, since what a Camp collects at registration depends on it. A draft may still change Category.
_Avoid_: type, tag (outside code)

**Category details**:
The fields only one Category has, such as a Camp's agenda: content shown on the Event, never a rule the app enforces (rules are columns every Event has). Checked in full when the Event is published and loosely while it is a draft. Details that can no longer be read are left off the Event page and reported, never replaced with defaults.
_Avoid_: metadata, extra fields, custom fields

**Season**:
The period of the Coptic year a Category belongs to, such as Kiahk to Nativity for Christmas Carols, or Passion Week, both ends included; most Categories have none and are open all year. The app works out its dates each year. Members see the Category's search filter during its Season. It may be chosen from 4 weeks before, so Events can be set up in time, until the Season ends; the rest of the year it is closed: it can't be given to a new Event or Series, changed to, or chosen by a draft being first published. Its Events still show and can still be edited. The day is taken on the calendar of whoever fills in the form. A retired Category is closed every day.
_Avoid_: window, availability period

**Happened**:
A published Event has happened once its start time has passed. It is then read-only: it can no longer be edited, cancelled or un-cancelled.
_Avoid_: past event, expired, finished

**Published**:
An Event others can see and attend; until then it is a draft. Publishing is one-way: a published Event never goes back to draft and is never deleted. Cancelling is how those who run it call it off, and a draft, which nobody has seen, is deleted instead; only a platform admin can take it down (see Removed). An Event can only be published with a start time still to come and an end after it. Every Event, camps included, has one start and one end; a camp's days run from its start to its end.
_Avoid_: public

**Live**:
A published Event is Live from its start until its end, unless it has been cancelled. Lists show an Event until it ends, so a Live Event stays listed, marked Live in place of its Category.
_Avoid_: ongoing, in progress, happening now

**Series lifecycle**:
Every change to a Series, and everything that must follow from it: its sessions being cancelled and coming back with it, followers coming and going, and which pages go stale. Only a Series that never had a published session can be deleted, and its drafts go with it; any other is cancelled instead (see Cancelled Series). A change and what it does to the Series' Events commit together or not at all.
_Avoid_: series DAL, series cache

**Cancelled Series**:
A Series that those who run it (its Managers, and the Admins above it) have called off, giving a reason. Every published session that hasn't happened is cancelled with it; one that is Live carries on. Its page stays open to all, saying why, but it leaves the public lists. Nothing about it or its published sessions can be changed, no session can be published in it or brought back alone, and it takes no new followers or requests to help. It can come back, and with it the sessions it took along that haven't started since; one cancelled for itself stays cancelled. A session cancelled with its Series has exactly the Series' cancellation time. Its followers, and the Attendees and savers of those sessions, hear once each, not once per session.
_Avoid_: ended Series, archived Series

**Attendee**:
A user registered for an Event. Only an Event that requires registration has Attendees: its capacity, the days it lets them choose and its required questions decide whether they may join. Registering again updates the registration; it never counts twice.
_Avoid_: RSVP, registrant (as a separate concept), guest

**Registration**:
What an Attendee gave when joining an Event: the days they chose and their answers to its Questions. An Attendee has exactly one per Event, and only what the Event collects is kept. Changing it replaces it whole, so whatever the Attendee clears is gone.
_Avoid_: RSVP, sign-up, response (when meaning the whole Registration)

**Question**:
Something an Event asks everyone who registers, required or not. A phone number or dietary needs are Questions like any other; the days an Attendee comes to are not, since the app enforces those. Once anyone has answered a Question it can't be changed or removed, and once anyone has registered, new or changed ones must be optional. An Event that doesn't require registration has none.
_Avoid_: custom field, registration option

**Saved**:
A user's "keep me posted" on one published Event, registration or not. It takes no spot and tells those running the Event nothing. Registering for an Event, or following its Series, counts as saving it, so those users are never asked to save it as well. In the app, following a Series reads as "Save series" or saving "All sessions"; "follow" there is kept for Churches, where following saves nothing.
_Avoid_: bookmark, interested, going

**Audience**:
Everyone who hears about an Event: its Attendees, those who saved it, and the followers of its Series. They get its reminder, and hear when it is changed, cancelled or back on, but never that it was Removed. Each user is in it once, however many ways they joined. When a whole Series is cancelled or back on, they are told of the Series once, not of each session.
_Avoid_: attendees (when meaning everyone notified), subscribers

## Moderation

**Report**:
A signed-in user telling platform admins that an Event, Series, Organiser, Church or person shouldn't be here, with a reason and perhaps a note. It keeps what its target said at the time, since that may be edited or deleted afterwards, and its photo can't be deleted by whoever uploaded it. A person is reported from where they were seen: among those running or asking to help with something, or an Event's Attendees. Reporting the same target again changes the open Report. Platform admins review all of a target's open Reports together: they dismiss them, mark them handled, or, for an Event or Series, make it Removed. Only platform admins see who reported.
_Avoid_: flag, complaint

**Removed**:
An Event or Series a platform admin has taken down. Nobody else can see it but those who may edit it, who are told why and can change nothing until it is restored. Its Audience is not told: an Event they need to hear about is cancelled first. A Series' sessions are Removed with it and come back with it, unless one was Removed for itself.
_Avoid_: deleted, hidden, unpublished

## Services

**Service**:
A time a Church meets to pray, such as its Divine Liturgy, shown on its page. It has a name picked from a list in code (`domains/services/names.ts`), or one the admin types; a start, perhaps an end; and perhaps a language and a note, such as "Kids", which tell apart several of the same service on one day. Nobody registers for one, saves one or is notified about one: what needs that is an Event. Only a Church admin changes a Church's Services. Their days and times are the Church's own, in its timezone.
_Avoid_: mass, service time, session (which is a Series' Event)

**Weekly service**:
A Service held on the same day every week. It can be cancelled for one date, which its page then says ("Not on Sun 3 Jan"). None is held in Passion Week.
_Avoid_: recurring event, regular service

**Feast service**:
A Service held every year at a feast, such as the Nativity Liturgy. Only its name and time are saved: the Coptic calendar gives its dates, so it comes back each year by itself. One year's date can be cancelled. Members see each date from 4 weeks before until it is over. Listed with Dated services as "special" in the app.
_Avoid_: annual event, holiday

**Dated service**:
A Service held once, on one date, such as a bishop's visit. Members see it from 4 weeks before until it is over. A feast held on another day than the calendar's is one of these.
_Avoid_: one-off, special event

**Passion Week**:
Lazarus Saturday to Easter Sunday, both included. A Church sets up its schedule once, in one form, by the day of the week it is on ("Good Friday"), and it comes back each year on that year's dates. It is shown in a tab of its own from 4 weeks before, with any Feast or Dated service that falls in it. It takes the place of the Weekly services, even at a Church that hasn't added its times. The Passion Week Category is for Events around it, such as palm weaving.
_Avoid_: Holy Week, Holy Pascha (in the app's own words)

## Access

**Grant**:
A role a user holds on one Church, Organiser, Series or Event. Grants only ever add access; there is no grant that takes access away. Granting a role never lowers one the user already holds on the same resource.
_Avoid_: permission, membership (when meaning the role itself), assignment

**Role**:
What a Grant lets its holder do, each role including those below it. A Church or an Organiser has a **Team**, who create Events and Series there and run only those they create, and **Admins**, who also edit it, choose its Team and run everything in it. A Series or an Event has **Managers** (edit, publish, cancel, delete, choose its people), **Editors** (edit) and **Helpers** (see who is coming): a role on that one thing, never one that creates elsewhere. Only a Church or Organiser role creates; a Series Manager also adds the Series' sessions.
_Avoid_: member (a Church's members are its congregation), staff, owner

**Capability**:
A single thing a user may do to a kind of resource, such as cancelling an Event or choosing a Church's people. In code, an `Action` on the Ability.
_Avoid_: permission, right

**Ability**:
Everything a user may do, derived from all of their Grants at once.
_Avoid_: permissions, access list

**Role cascade**:
A Grant reaches down the hierarchy Church → Organiser → Series → Event: a Church Admin runs every Organiser, Series and Event in that Church, an Organiser Admin every Series and Event it hosts, and a Series role is that role on every session in the Series. A Team role reaches nothing below; its holder runs what they create through the Creator Grant. Hosting directly as the Church needs a Church role; an Organiser role only lets a user create under that Organiser.
_Avoid_: inheritance

**Access request**:
A user asking to help with one Church, Organiser, Series or Event. Someone who may choose that resource's people approves or denies it (for an Event, that includes its Series' Managers). Approving gives the role the reviewer picks, the resource's lowest unless they pick another, and revoking takes back only the role it gave. A draft takes none (to anyone who can't edit it, it doesn't exist), nor does an Event that has happened or was cancelled, nor a Cancelled Series, and those still pending on one of these wait on nobody. While a request stands approved, its requester can't ask again.
_Avoid_: approval, application

**Helper**:
The lowest role on a Series or an Event: sees who is coming and their answers, and nothing more. Never a draft, which is only for those who may edit it. A resource's Helpers page lists everyone holding a role on that resource, however they got it, and everyone who asked to help with it; those who only reach it through the Role cascade are not listed. Whoever may choose its people removes them there, except themselves and a Church's Admins.
_Avoid_: staff, volunteer

**Creator Grant**:
Manager of the Event or Series a user creates (or the draft they move to another Church or Organiser), unless a role above already lets them run everything there: an Admin's, or a Series Manager's for a session. Only those who already run a draft (may choose its people) may move it, so an Editor never becomes Manager this way. It is a normal Grant, so it can be removed or handed to someone else.
_Avoid_: ownership, owner (an Event's owner is its Owning Church)

**Manage hub**:
The one screen (the Manage tab) from which a user holding any Grant reaches everything they may run, grouped by level of the Role cascade: their Churches, their Organisers, then their Events and Series; and, for a platform admin, the Reports to review. It shows only what the user controls or what concerns them; a row with nothing behind it is left out, and a user with nothing to manage yet is told so. Above them, **Needs attention** lists what waits on the user: the pending Access requests they may approve or deny, oldest first. A platform admin, who may review anything but is asked only when nobody else can, sees just the requests they were asked about. While anything waits, an open Report included, the Manage tab shows a dot.
_Avoid_: admin dashboard, mod dashboard, tools
