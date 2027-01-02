"use client";

import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { shareLink } from "../lib/share-link";

interface ShareButtonProps {
  title: string;
  // The page's own path, without a query.
  path: string;
}

export function ShareButton({ title, path }: ShareButtonProps) {
  async function share() {
    const url = new URL(path, window.location.origin).toString();
    const result = await shareLink({ title, url });
    if (result === "copied") toast.success("Link copied");
    if (result === "failed") toast.error("Couldn't copy the link");
  }

  return (
    <Button
      variant="outline"
      size="icon"
      aria-label="Share"
      onClick={() => void share()}
    >
      <Share2 />
    </Button>
  );
}
