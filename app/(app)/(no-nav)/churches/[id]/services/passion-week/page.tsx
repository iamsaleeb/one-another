import { PageHeader } from "@/components/page-header";
import { isInRange, passionWeek } from "@/lib/coptic-calendar";
import { PassionWeekForm } from "@/domains/services/components/passion-week-form";
import { requireManageServices } from "@/domains/services/manage";

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata = { title: "Passion Week" };

// The current Passion Week, or the next one.
export default async function PassionWeekPage({ params }: Props) {
  const { id } = await params;
  const { name, dated, now } = await requireManageServices(id);
  const week = passionWeek(now.day);

  return (
    <div className="pb-floating-bar mx-auto max-w-lg">
      <PageHeader title="Passion Week" description={name} />
      <div className="px-4">
        <PassionWeekForm
          churchId={id}
          from={week.from}
          saved={dated.filter((s) => isInRange(week, s.date))}
        />
      </div>
    </div>
  );
}
