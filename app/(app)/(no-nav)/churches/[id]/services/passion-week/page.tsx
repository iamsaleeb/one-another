import { PageHeader } from "@/components/page-header";
import { passionWeek } from "@/lib/coptic-calendar";
import { PassionWeekForm } from "@/domains/services/components/passion-week-form";
import { requireManageServices } from "@/domains/services/manage";

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata = { title: "Passion Week" };

// The Passion Week of every year, with the dates of the current or next one.
export default async function PassionWeekPage({ params }: Props) {
  const { id } = await params;
  const { name, services, now } = await requireManageServices(id);

  return (
    <div className="pb-floating-bar mx-auto max-w-lg">
      <PageHeader title="Passion Week" description={name} />
      <div className="px-4">
        <PassionWeekForm
          churchId={id}
          from={passionWeek(now.day).from}
          saved={services.passionWeek}
        />
      </div>
    </div>
  );
}
