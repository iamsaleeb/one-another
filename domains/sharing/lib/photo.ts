import sharp from "sharp";
import { isBlobUrl } from "@/domains/upload/lib/paths";
import { IMAGE_SIZE } from "./image-size";

// Above the 4 MB an upload may be.
const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 3000;
// A small file can unpack to an enormous picture.
const MAX_PIXELS = 50_000_000;

// The photo as a JPEG that fills a link preview, or null when there is none to
// show. A stored photo can be any address, so only our own store is asked.
export async function loadPhoto(url: string | null): Promise<Buffer | null> {
  if (!url || !isBlobUrl(url)) return null;
  try {
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Status ${response.status}`);
    return await sharp(await readLimited(response), {
      limitInputPixels: MAX_PIXELS,
    })
      // As the camera was held.
      .rotate()
      .resize({ ...IMAGE_SIZE, fit: "cover" })
      // Transparent parts would come out black.
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 85 })
      .toBuffer();
  } catch (err) {
    console.error("Failed to load a photo for a link preview:", err);
    return null;
  }
}

async function readLimited(response: Response): Promise<Buffer> {
  const tooBig = () => new Error(`Over ${MAX_BYTES} bytes`);
  if (Number(response.headers.get("content-length")) > MAX_BYTES) {
    await response.body?.cancel();
    throw tooBig();
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  // Leaving the loop early also stops the download.
  for await (const chunk of response.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BYTES) throw tooBig();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
