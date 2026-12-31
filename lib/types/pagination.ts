export interface EventCardItem {
  id: string;
  datetime: Date | null;
  endDatetime: Date | null;
  title: string;
  // A Category id.
  category: string;
  cancelledAt?: Date | null;
  isDraft?: boolean;
  photoUrl?: string | null;
  church: { name: string } | null;
  // Who hosts it within its Church, if not the Church itself.
  organiser?: { name: string } | null;
  // Only on the user's own lists: whether they registered for it.
  isRegistered?: boolean;
  // Only on the next session of a Series the user follows, shown for all of
  // its sessions: how often it meets, and how many come after this one.
  series?: { cadence: string; more: number };
}

export type LoadMoreFn = (
  cursor: string | null
) => Promise<{ items: EventCardItem[]; nextCursor: string | null }>;
