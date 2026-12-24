import { Card } from "@/components/ui/card";
import type { Metadata } from "next";
import { auth } from "@/auth";
import { getProfileUser } from "@/domains/profile/actions/data";
import { loadGrants } from "@/domains/roles/lib/grants";
import { ROLES } from "@/domains/roles/lib/roles";
import { SignOutButton } from "@/domains/auth/components/sign-out-button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Bell,
  CalendarDays,
  Phone,
  ScrollText,
  Shield,
  UserPen,
  UserX,
} from "lucide-react";
import { getInitials } from "@/lib/utils";
import { InfoField } from "@/components/info-field";
import { LinkRow } from "@/components/link-row";
import { ListCard } from "@/components/list-card";
import { RoleBadge, type RoleBadgeRole } from "./_components/role-badge";
import { version } from "@/package.json";
import { formatDateOnly } from "@/lib/datetime";

export const metadata: Metadata = {
  title: "Profile",
};

export default async function ProfilePage() {
  const session = await auth();
  const user = session?.user;

  const [dbUser, grants] = user?.id
    ? await Promise.all([getProfileUser(user.id), loadGrants(user.id)])
    : [null, null];

  // Display only: the highest Church-level role the user holds.
  const badgeRole: RoleBadgeRole | null = grants?.isPlatformAdmin
    ? "PLATFORM_ADMIN"
    : (ROLES.CHURCH.findLast((role) =>
        grants?.held.some((g) => g.role === role)
      ) ?? null);

  return (
    <div className="flex flex-col gap-6 px-4 pt-2 pb-8">
      {/* Profile header */}
      <Card size="padded" className="flex-row items-center">
        <Avatar className="size-16 shrink-0 text-xl">
          <AvatarImage src={user?.image ?? ""} className="object-cover" />
          <AvatarFallback className="bg-tone text-tone-foreground font-semibold">
            {getInitials(user?.name, user?.email)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold">{user?.name ?? "User"}</h1>
          <p className="text-muted-foreground truncate text-sm">
            {user?.email}
          </p>
          {badgeRole && <RoleBadge role={badgeRole} />}
        </div>
      </Card>

      {(dbUser?.phone || dbUser?.dateOfBirth) && (
        <ListCard>
          {dbUser.phone && (
            <div role="listitem">
              <InfoField className="px-4 py-3" icon={Phone} label="Phone">
                {dbUser.phone}
              </InfoField>
            </div>
          )}
          {dbUser.dateOfBirth && (
            <div role="listitem">
              <InfoField
                className="px-4 py-3"
                icon={CalendarDays}
                label="Date of birth"
              >
                {formatDateOnly(dbUser.dateOfBirth)}
              </InfoField>
            </div>
          )}
        </ListCard>
      )}

      <ListCard title="Settings">
        <LinkRow href="/profile/edit" icon={<UserPen />} title="Edit Profile" />
        <LinkRow
          href="/profile/notifications"
          icon={<Bell />}
          title="Notifications"
        />
      </ListCard>

      <ListCard title="Legal">
        <LinkRow href="/privacy" icon={<Shield />} title="Privacy Policy" />
        <LinkRow href="/terms" icon={<ScrollText />} title="Terms of Service" />
      </ListCard>

      <ListCard title="Account" note={`Version ${version}`}>
        <div role="listitem">
          <SignOutButton />
        </div>
        <LinkRow
          href="/profile/account"
          icon={<UserX />}
          title="Delete Account"
          destructive
        />
      </ListCard>
    </div>
  );
}
