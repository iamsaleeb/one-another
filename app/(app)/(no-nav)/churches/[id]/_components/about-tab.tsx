import { Calendar, Globe, MapPin, Phone, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/section-heading";
import { TextLink } from "@/components/text-link";
import { InfoField } from "@/components/info-field";
import type { getChurchById } from "@/domains/churches/actions/data";
import { formatFullAddress } from "@/lib/address";

type ChurchWithDetails = NonNullable<Awaited<ReturnType<typeof getChurchById>>>;

interface AboutTabProps {
  church: ChurchWithDetails;
}

export function AboutTab({ church }: AboutTabProps) {
  return (
    <div className="flex flex-col gap-5">
      {/* Description */}
      <section>
        <SectionHeading className="mb-2">About</SectionHeading>
        <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-line">
          {church.description}
        </p>
      </section>

      {/* Details */}
      <section>
        <SectionHeading className="mb-3">Details</SectionHeading>
        <Card size="padded">
          <InfoField icon={Users} label="Followers">
            {church._count.followers.toLocaleString()}
          </InfoField>
          {church.founded && (
            <InfoField icon={Calendar} label="Founded">
              {church.founded}
            </InfoField>
          )}
          {church.address && (
            <InfoField icon={MapPin} label="Address">
              {formatFullAddress(church.address)}
            </InfoField>
          )}
          {church.phone && (
            <InfoField icon={Phone} label="Phone">
              {church.phone}
            </InfoField>
          )}
          {church.website && (
            <InfoField icon={Globe} label="Website">
              <TextLink
                href={`https://${church.website}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {church.website}
              </TextLink>
            </InfoField>
          )}
        </Card>
      </section>
    </div>
  );
}
