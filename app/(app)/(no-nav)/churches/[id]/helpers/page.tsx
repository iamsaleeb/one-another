import { notFound } from "next/navigation";
import { getChurchById } from "@/domains/churches/actions/data";
import { getAbility, churchSubject } from "@/domains/roles";
import { HelpersScreen } from "@/domains/access-requests/components/helpers-screen";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const church = await getChurchById(id);
  return { title: church ? `Helpers — ${church.name}` : "Helpers" };
}

export default async function ChurchHelpersPage({ params }: Props) {
  const [{ id }, ability] = await Promise.all([params, getAbility()]);
  const church = await getChurchById(id);
  if (!church) notFound();

  if (!ability.can("manage_people", churchSubject({ id }))) notFound();

  return (
    <HelpersScreen
      resourceType="CHURCH"
      resourceId={id}
      resourceName={church.name}
    />
  );
}
