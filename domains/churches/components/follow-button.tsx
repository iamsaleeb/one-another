"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  followChurchAction,
  unfollowChurchAction,
} from "@/domains/churches/actions/churches";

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
  const [isPending, startTransition] = useTransition();
  // Flips the moment it is tapped; the server's answer replaces it, and an
  // error puts it back.
  const [following, setFollowing] = useOptimistic(isFollowing);

  function handleClick() {
    if (!isAuthenticated) {
      router.push(loginUrl);
      return;
    }
    startTransition(async () => {
      setFollowing(!following);
      const result = following
        ? await unfollowChurchAction(churchId)
        : await followChurchAction(churchId);
      if (result?.error) toast.error(result.error);
    });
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
      {following && <Check className="size-4" />}
      {following ? "Following" : "Follow"}
    </Button>
  );
}
