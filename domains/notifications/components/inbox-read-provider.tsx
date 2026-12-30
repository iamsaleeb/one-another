"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useOptimistic,
  useState,
} from "react";

interface InboxRead {
  // Everything in the Inbox is being marked read and the screen already
  // shows it so; false again once the server has answered.
  markingAllRead: boolean;
  // A useOptimistic setter: call it inside the transition that marks read.
  showAllRead: () => void;
  // The bottom nav has hydrated. Marking read before that would change it while
  // React still matches it to the server's HTML, which has the dot.
  navReady: boolean;
  onNavReady: () => void;
}

const NOT_MARKING: InboxRead = {
  markingAllRead: false,
  showAllRead: () => {},
  navReady: true,
  onNavReady: () => {},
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
  const [navReady, setNavReady] = useState(false);
  const onNavReady = useCallback(() => setNavReady(true), []);
  const value = useMemo(
    () => ({ markingAllRead, showAllRead, navReady, onNavReady }),
    [markingAllRead, showAllRead, navReady, onNavReady]
  );
  return <InboxReadContext value={value}>{children}</InboxReadContext>;
}

export function useInboxRead(): InboxRead {
  return useContext(InboxReadContext);
}
