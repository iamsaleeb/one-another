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
  // Only in "Near me": how far away it is, in metres.
  distance?: number;
}

export type LoadMoreFn = (
  cursor: string | null
) => Promise<{ items: EventCardItem[]; nextCursor: string | null }>;
