import { notFound } from "next/navigation";
import { Flag } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { LinkRow } from "@/components/link-row";
import { ListCard } from "@/components/list-card";
import { PageHeader } from "@/components/page-header";
import {
  Tabs,
  TabsBar,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  getReportGroups,
  type ReportGroup,
} from "@/domains/moderation/dal/reports";
import {
  REASON_LABELS,
  TARGET_LABELS,
  reportHref,
} from "@/domains/moderation/lib/targets";
import { requireSignedIn } from "@/domains/roles";
import { isPlatformAdmin } from "@/domains/roles/lib/ability";

export const metadata = { title: "Reports" };

// What people have reported, one row per target (see Report in GLOSSARY.md).
export default async function ReportsPage() {
  const { ability } = await requireSignedIn();
  if (!isPlatformAdmin(ability)) notFound();

  const [open, done] = await Promise.all([
    getReportGroups(ability, "open"),
    getReportGroups(ability, "done"),
  ]);

  return (
    <div className="flex flex-col">
      <PageHeader title="Reports" />
      <Tabs defaultValue="open">
        <TabsBar>
          <TabsList variant="line" className="w-full">
            <TabsTrigger value="open">Open</TabsTrigger>
            <TabsTrigger value="done">Done</TabsTrigger>
          </TabsList>
        </TabsBar>
        <div className="px-4 pt-5 pb-6">
          <TabsContent value="open">
            <Groups groups={open} />
          </TabsContent>
          <TabsContent value="done">
            <Groups groups={done} />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}

function Groups({ groups }: { groups: ReportGroup[] }) {
  if (groups.length === 0)
    return <EmptyState icon={<Flag />} title="Nothing to review" />;

  return (
    <ListCard>
      {groups.map(({ target, name, reason, count }) => (
        <LinkRow
          key={`${target.type}:${target.id}`}
          href={reportHref(target)}
          title={name}
          description={`${TARGET_LABELS[target.type]} · ${REASON_LABELS[reason]}`}
          badge={count}
        />
      ))}
    </ListCard>
  );
}
