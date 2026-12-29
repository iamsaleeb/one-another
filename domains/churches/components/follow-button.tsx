"use client";

import { useRouter } from "next/navigation";
import { Check } from "@/components/animate-ui/icons/check";
import { Button } from "@/components/ui/button";
import {
  followChurchAction,
  unfollowChurchAction,
} from "@/domains/churches/actions/churches";
import { offerPush } from "@/domains/notifications/lib/push-permission";
import { useOptimisticToggle } from "@/hooks/use-optimistic-toggle";

interface FollowButtonProps {
  churchId: string;
  isFollowing: boolean;
  isAuthenticated: boolean;
  loginUrl: string;
  size?: "default" | "sm";
}

export function FollowButton({
  churchId,
  isFollowing,
  isAuthenticated,
  loginUrl,
  size = "default",
}: FollowButtonProps) {
  const router = useRouter();
  const {
    shown: following,
    isPending,
    toggle,
  } = useOptimisticToggle(isFollowing, {
    on: async () => {
      const result = await followChurchAction(churchId);
      if (!result.error) offerPush();
      return result;
    },
    off: () => unfollowChurchAction(churchId),
  });

  function handleClick() {
    if (!isAuthenticated) {
      router.push(loginUrl);
      return;
    }
    toggle();
  }

  return (
    <Button
      onClick={handleClick}
      disabled={isPending}
      variant={following ? "outline" : "default"}
      size={size}
      className={following ? "gap-1.5" : ""}
      aria-pressed={following}
    >
      {following && (
        <Check className="size-4" animate={isPending} completeOnStop />
      )}
      {following ? "Following" : "Follow"}
    </Button>
  );
}
