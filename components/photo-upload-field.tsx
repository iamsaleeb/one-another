"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { upload } from "@vercel/blob/client";
import { useSession } from "next-auth/react";
import { ImageIcon, X } from "lucide-react";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Progress } from "@/components/ui/progress";
import { deleteUploadedFileAction } from "@/domains/upload/actions/upload";
import { uploadPathname } from "@/domains/upload/lib/paths";

const MAX_SIZE_BYTES = 4 * 1024 * 1024;

interface PhotoUploadFieldProps {
  variant: "profile" | "cover";
  value: string | undefined;
  onChange: (url: string | undefined) => void;
  // Goes on the file input, so a label pointing at it opens the picker.
  id?: string;
  "aria-invalid"?: boolean;
}

export function PhotoUploadField({
  variant,
  value,
  onChange,
  id,
  "aria-invalid": ariaInvalid,
}: PhotoUploadFieldProps) {
  const userId = useSession().data?.user?.id;
  const inputRef = useRef<HTMLInputElement>(null);
  const [localUrl, setLocalUrl] = useState(value);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadingFilename, setUploadingFilename] = useState<string | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const isUploading = uploadProgress !== null;
  const label = variant === "profile" ? "Add photo" : "Add cover photo";

  async function handleFile(file: File) {
    setError(null);

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError("Image must be 4MB or less.");
      return;
    }

    setUploadingFilename(file.name);
    setUploadProgress(0);

    try {
      if (!userId) throw new Error("Not signed in");
      const blob = await upload(
        uploadPathname(variant, userId, file.name),
        file,
        {
          access: "public",
          handleUploadUrl: "/api/upload",
          clientPayload: variant,
          onUploadProgress: ({ percentage }) => {
            setUploadProgress(percentage);
          },
        }
      );
      setUploadProgress(null);
      setUploadingFilename(null);
      setLocalUrl(blob.url);
      onChange(blob.url);
    } catch {
      setUploadProgress(null);
      setUploadingFilename(null);
      setError("Upload failed. Please try again.");
    }
  }

  async function handleRemove() {
    if (!localUrl) return;
    setError(null);
    setIsDeleting(true);
    try {
      await deleteUploadedFileAction(localUrl);
      setLocalUrl(undefined);
      onChange(undefined);
    } catch {
      setError("Failed to remove photo. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  }

  if (localUrl) {
    const isProfile = variant === "profile";
    return (
      <div className="flex flex-col gap-2">
        {/* next/image rather than AvatarImage, to keep image optimisation. */}
        {isProfile ? (
          <Avatar className="bg-muted mx-auto size-24">
            <Image
              src={localUrl}
              alt="Profile photo"
              fill
              className="object-cover"
              sizes="96px"
            />
          </Avatar>
        ) : (
          <AspectRatio
            ratio={16 / 9}
            className="bg-muted overflow-hidden rounded-xl"
          >
            <Image
              src={localUrl}
              alt="Cover photo"
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 50vw"
            />
          </AspectRatio>
        )}
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={handleRemove}
          disabled={isDeleting}
        >
          {isDeleting ? <Spinner /> : <X />}
          {isDeleting ? "Removing..." : "Remove photo"}
        </Button>
        <FieldError>{error}</FieldError>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <input
        ref={inputRef}
        id={id}
        aria-invalid={ariaInvalid}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleInputChange}
      />
      {/* The app runs on phones only, so there is no drag and drop: the
          button opens the system photo picker. */}
      <Empty className="border-input rounded-xl border-2 p-6">
        {isUploading ? (
          <div className="flex w-full flex-col items-center gap-3">
            <p className="text-muted-foreground max-w-full truncate px-4 text-sm">
              {uploadingFilename}
            </p>
            <Progress value={uploadProgress} className="w-full" />
            <p className="text-muted-foreground text-xs">{uploadProgress}%</p>
          </div>
        ) : (
          <>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ImageIcon />
              </EmptyMedia>
              <EmptyDescription>Images up to 4MB</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                type="button"
                aria-invalid={ariaInvalid}
                onClick={() => inputRef.current?.click()}
              >
                {label}
              </Button>
            </EmptyContent>
          </>
        )}
      </Empty>
      <FieldError>{error}</FieldError>
    </div>
  );
}
