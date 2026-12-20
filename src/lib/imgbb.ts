import { env } from "../config/env.js";
import { ApiError } from "../utils/api-error.js";

export async function uploadToImgbb(buffer: Buffer, fileName: string): Promise<string> {
  if (!env.IMGBB_API_KEY) throw new ApiError(503, "Image uploads are not configured.");
  const form = new FormData();
  form.append("image", buffer.toString("base64"));
  form.append("name", fileName.replace(/\.[^.]+$/, "").slice(0, 60));
  const response = await fetch(`https://api.imgbb.com/1/upload?key=${env.IMGBB_API_KEY}`, {
    method: "POST",
    body: form,
  });
  const result = (await response.json().catch(() => null)) as { data?: { display_url?: string; url?: string } } | null;
  const url = result?.data?.display_url ?? result?.data?.url;
  if (!response.ok || !url) throw new ApiError(502, "The image host rejected the upload. Try another image.");
  return url;
}
