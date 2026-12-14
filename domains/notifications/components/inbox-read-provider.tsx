"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useOptimistic,
} from "react";

interface InboxRead {
  // Everything in the Inbox is being marked read and the screen already
  // shows it so; false again once the server has answered.
  markingAllRead: boolean;
  // A useOptimistic setter: call it inside the transition that marks read.
  showAllRead: () => void;
}

const NOT_MARKING: InboxRead = {
  markingAllRead: false,
  showAllRead: () => {},
};

const InboxReadContext = createContext<InboxRead>(NOT_MARKING);

/**
 * Shares one optimistic "all read" between the Inbox, which marks
 * notifications read, and the bottom nav, whose Inbox dot it clears.
 */
export function InboxReadProvider({ children }: { children: React.ReactNode }) {
  const [markingAllRead, setMarkingAllRead] = useOptimistic(false);
  const showAllRead = useCallback(
    () => setMarkingAllRead(true),
    [setMarkingAllRead]
  );
  const value = useMemo(
    () => ({ markingAllRead, showAllRead }),
    [markingAllRead, showAllRead]
  );
  return <InboxReadContext value={value}>{children}</InboxReadContext>;
}

export function useInboxRead(): InboxRead {
  return useContext(InboxReadContext);
}
