import { notFound } from "next/navigation";
import { getOrganiserById } from "@/domains/organisers/actions/data";
import { getAbility, organiserSubject } from "@/domains/roles";
import { HelpersScreen } from "@/domains/access-requests/components/helpers-screen";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const organiser = await getOrganiserById(id);
  return { title: organiser ? `Helpers — ${organiser.name}` : "Helpers" };
}

export default async function OrganiserHelpersPage({ params }: Props) {
  const [{ id }, ability] = await Promise.all([params, getAbility()]);
  const organiser = await getOrganiserById(id);
  if (!organiser) notFound();

  if (!ability.can("manage_people", organiserSubject(organiser))) notFound();

  return (
    <HelpersScreen
      resourceType="ORGANISER"
      resourceId={id}
      resourceName={organiser.name}
    />
  );
}
