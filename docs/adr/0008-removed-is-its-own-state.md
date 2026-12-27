# Removed is its own state

A platform admin can take down an Event or a Series. That is a state of its own,
`removedAt` with a reason and who did it, beside draft and cancelled rather than
either of them.

## Why

- **Not a draft.** Publishing is one-way, and much relies on it: a draft can be
  deleted, moved to another Church and published again by those who run it.
- **Not cancelled.** Cancelling tells the Audience, on a page they can still
  open, and can be undone by those who run the Event. Someone harassed by an
  Event's content shouldn't be sent back to it.
- One rule for reads (`domains/events/lib/visibility.ts`) and one guard for
  writes (the Event and Series lifecycles) cover it, so a new screen can't
  forget it.

## Sessions of a removed Series

They are removed because their Series is, and keep no mark of their own.
Restoring the Series brings back exactly the sessions it hid; one that was
removed for itself stays removed.

## The Audience isn't told

A notice would repeat what was just taken down. If people need to know that an
Event is off, a platform admin cancels it first, then removes it.

## The photo stays in storage

Restoring has to bring it back, so removing deletes no file. Anyone who kept the
photo's own address can still open it.

## Considered Options

- **Deleting**: nothing to restore after a mistake, and Attendees' registrations
  would go with it.
- **Copying `removedAt` onto each session**: simpler queries, but restoring a
  Series couldn't tell which sessions it had hidden.
