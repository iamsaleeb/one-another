import { notFound, redirect } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { getChurchById } from "@/domains/churches/actions/data";
import { OrganiserForm } from "@/domains/organisers/components/organiser-form";
import {
  getAbility,
  getSessionUserId,
  organiserSubject,
} from "@/domains/roles";

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata = { title: "New Organiser" };

// Only a Church admin creates an Organiser (see Organiser in GLOSSARY.md).
export default async function NewOrganiserPage({ params }: Props) {
  const { id } = await params;
  const [church, userId, ability] = await Promise.all([
    getChurchById(id),
    getSessionUserId(),
    getAbility(),
  ]);

  if (!userId) redirect("/");
  if (!church) notFound();
  if (!ability.can("create", organiserSubject({ churchId: id }))) notFound();

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title={`New Organiser — ${church.name}`} />
      <div className="px-4 pb-6">
        <Card>
          <CardContent>
            <OrganiserForm churchId={id} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
