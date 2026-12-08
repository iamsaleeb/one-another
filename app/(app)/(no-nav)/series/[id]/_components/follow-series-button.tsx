"use client";

import { useOptimistic, useTransition } from "react";
import { haptic, hapticForResult } from "@/lib/native/haptics";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  followSeriesAction,
  unfollowSeriesAction,
} from "@/domains/series/actions/series";
import { BottomBar } from "@/components/bottom-bar";

interface FollowSeriesButtonProps {
  seriesId: string;
  seriesName: string;
  isFollowing: boolean;
  followerCount: number;
  isAuthenticated: boolean;
}

export function FollowSeriesButton({
  seriesId,
  seriesName,
  isFollowing,
  followerCount,
  isAuthenticated,
}: FollowSeriesButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [optimisticFollowing, setOptimisticFollowing] =
    useOptimistic(isFollowing);

  const displayCount =
    optimisticFollowing !== isFollowing
      ? optimisticFollowing
        ? followerCount + 1
        : followerCount - 1
      : followerCount;

  function handleClick() {
    // Signed out, saving starts at login and comes back here.
    if (!isAuthenticated) {
      router.push(
        `/login?callbackUrl=/series/${seriesId}&intent=save&label=${encodeURIComponent(seriesName)}`
      );
      return;
    }
    haptic("tap");
    startTransition(async () => {
      setOptimisticFollowing(!optimisticFollowing);
      const result = hapticForResult(
        optimisticFollowing
          ? await unfollowSeriesAction(seriesId)
          : await followSeriesAction(seriesId),
        null
      );
      if (result.error) {
        setOptimisticFollowing(optimisticFollowing);
      }
    });
  }

  return (
    <BottomBar>
      <div className="flex items-center justify-between gap-4 px-4 py-4">
        <div className="flex flex-col gap-0.5">
          <p className="text-muted-foreground text-xs">Saved by</p>
          <p className="text-base font-bold">{displayCount}</p>
        </div>

        <Button
          onClick={handleClick}
          disabled={isPending}
          variant={optimisticFollowing ? "outline" : "default"}
          className={optimisticFollowing ? "gap-1.5" : ""}
        >
          {optimisticFollowing && <Check className="size-4" />}
          {/* Following a Series saves every session, so it reads as saving. */}
          {optimisticFollowing ? "Saved" : "Save series"}
        </Button>
      </div>
    </BottomBar>
  );
}
