import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { getChurchById } from "@/domains/churches/actions/data";
import { ChurchAddressForm } from "@/domains/churches/components/church-address-form";
import { addressChoice } from "@/domains/locations/lib/place";
import { churchSubject, requireSignedIn } from "@/domains/roles";

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata = { title: "Church Address" };

export default async function EditChurchAddressPage({ params }: Props) {
  const { id } = await params;
  const [church, { ability }] = await Promise.all([
    getChurchById(id),
    requireSignedIn(),
  ]);

  if (!church) notFound();
  if (!ability.can("update", churchSubject(church))) notFound();

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Church Address" />
      <div className="px-4 pb-6">
        <Card className="gap-0 p-5">
          <ChurchAddressForm
            churchId={church.id}
            address={addressChoice(church.address)}
          />
        </Card>
      </div>
    </div>
  );
}
