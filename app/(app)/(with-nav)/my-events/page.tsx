import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/page-header";
import {
  getMyEventsPaged,
  getMyRegistrationsPaged,
} from "@/domains/events/actions/data";
import { MyEventsTabs } from "./_components/my-events-tabs";

export default async function MyEventsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const userId = session.user.id;

  const [upcomingPage, registeredPage] = await Promise.all([
    getMyEventsPaged(userId, null),
    getMyRegistrationsPaged(userId, null),
  ]);

  return (
    <div className="flex flex-col">
      <PageHeader
        title="My Events"
        description={`${upcomingPage.items.length}${upcomingPage.nextCursor ? "+" : ""} upcoming`}
      />
      <MyEventsTabs
        upcomingPage={upcomingPage}
        registeredPage={registeredPage}
      />
    </div>
  );
}
