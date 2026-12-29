import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/page-header";
import { PushOffCard } from "@/domains/notifications/components/push-off-card";
import {
  getInboxNotifications,
  INBOX_PAGE_SIZE,
} from "@/domains/notifications/inbox";
import { InboxTabs } from "./_components/inbox-tabs";

export const metadata: Metadata = {
  title: "Inbox",
};

export default async function InboxPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  const { items, nextCursor } = await getInboxNotifications({
    userId: session.user.id,
    limit: INBOX_PAGE_SIZE,
  });

  return (
    <div className="flex flex-col">
      <PageHeader title="Inbox" />
      <PushOffCard dismissible className="mx-4 mb-4" />
      <InboxTabs initialNotifications={items} nextCursor={nextCursor} />
    </div>
  );
}
