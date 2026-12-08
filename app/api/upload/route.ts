import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { hasAnyGrant } from "@/domains/roles/lib/ability";
import { getAbility } from "@/domains/roles/lib/get-ability";
import { uploadOwner, type UploadVariant } from "@/domains/upload/lib/paths";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = (await request.json()) as HandleUploadBody;
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const session = await auth();

        if (!session?.user?.id) {
          throw new Error("Unauthorized");
        }

        const variant: UploadVariant =
          clientPayload === "cover"
            ? "cover"
            : clientPayload === "response"
              ? "response"
              : "profile";

        // Uploads must land under the uploader's own prefix, which is what
        // lets deleteUploadedFileAction limit deletes to the owner.
        if (
          !pathname.startsWith(`${variant}/`) ||
          uploadOwner(pathname) !== session.user.id
        ) {
          throw new Error("Forbidden");
        }

        if (variant === "cover") {
          // Coarse gate: covers are for those who manage, and any Grant (down to
          // EVENT_EDITOR on one Event) may change one. Permission on the
          // specific Event/Series is enforced by the write that saves the URL.
          if (!hasAnyGrant(await getAbility())) {
            throw new Error("Forbidden");
          }
        }

        return {
          allowedContentTypes:
            variant === "response"
              ? [
                  "image/jpeg",
                  "image/png",
                  "image/webp",
                  "image/gif",
                  "image/avif",
                  "application/pdf",
                  "application/msword",
                  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                ]
              : [
                  "image/jpeg",
                  "image/png",
                  "image/webp",
                  "image/gif",
                  "image/avif",
                ],
          maximumSizeInBytes:
            variant === "response" ? 10 * 1024 * 1024 : 4 * 1024 * 1024,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({
            userId: session.user.id,
            variant,
          }),
        };
      },
      onUploadCompleted: async () => {
        // URL is returned to the client and saved via the form's onChange
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    const message = (error as Error).message;
    const status =
      message === "Unauthorized" ? 401 : message === "Forbidden" ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
