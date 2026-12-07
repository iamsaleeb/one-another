import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { getOrganiserById } from "@/domains/organisers/actions/data";
import { OrganiserForm } from "@/domains/organisers/components/organiser-form";
import {
  getAbility,
  getSessionUserId,
  organiserSubject,
} from "@/domains/roles";

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata = { title: "Edit Organiser" };

export default async function EditOrganiserPage({ params }: Props) {
  const { id } = await params;
  const [organiser, userId, ability] = await Promise.all([
    getOrganiserById(id),
    getSessionUserId(),
    getAbility(),
  ]);

  if (!userId) redirect("/");
  if (!organiser) notFound();
  if (!ability.can("update", organiserSubject(organiser))) notFound();

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Edit Organiser" />
      <div className="px-4 pb-6">
        <Card className="gap-0 p-5">
          <OrganiserForm
            organiser={{
              id: organiser.id,
              name: organiser.name,
              description: organiser.description,
              photoUrl: organiser.photoUrl,
            }}
          />
        </Card>
      </div>
    </div>
  );
}
