export interface EventCardItem {
  id: string;
  datetime: Date | null;
  endDatetime: Date | null;
  title: string;
  // A Category id.
  category: string;
  host: string | null;
  cancelledAt?: Date | null;
  isDraft?: boolean;
  photoUrl?: string | null;
  church: { name: string } | null;
  // Only on the user's own lists: whether they registered for it.
  isRegistered?: boolean;
}

export type LoadMoreFn = (
  cursor: string | null
) => Promise<{ items: EventCardItem[]; nextCursor: string | null }>;
