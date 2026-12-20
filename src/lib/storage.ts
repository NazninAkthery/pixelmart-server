import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import { ApiError } from "../utils/api-error.js";

/**
 * Product files are stored in Cloudinary as private raw assets.
 * MongoDB keeps only the storage key (public_id); downloads use short-lived signed URLs.
 */
const configured = Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);

if (configured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

const FOLDER = "pixelmart/products";

function ensureConfigured() {
  if (!configured) throw new ApiError(503, "File storage is not configured.");
}

/** Signed parameters that let the browser upload one private file straight to storage. */
export function createUploadSignature(sellerId: string) {
  ensureConfigured();
  const timestamp = Math.round(Date.now() / 1000);
  const folder = `${FOLDER}/${sellerId}`;
  const params = { folder, timestamp, type: "private" };
  const signature = cloudinary.utils.api_sign_request(params, env.CLOUDINARY_API_SECRET);
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/raw/upload`,
    apiKey: env.CLOUDINARY_API_KEY,
    ...params,
    signature,
  };
}

/** Confirms the key belongs to this seller's folder and returns the stored size in bytes. */
export async function inspectStoredFile(fileKey: string, sellerId: string) {
  ensureConfigured();
  if (!fileKey.startsWith(`${FOLDER}/${sellerId}/`)) {
    throw ApiError.badRequest("The uploaded file does not belong to your account.");
  }
  try {
    const resource = await cloudinary.api.resource(fileKey, { resource_type: "raw", type: "private" });
    return { bytes: Number(resource.bytes) };
  } catch {
    throw ApiError.badRequest("The uploaded product file could not be found. Please upload it again.");
  }
}

export function signedDownloadUrl(fileKey: string) {
  ensureConfigured();
  return cloudinary.utils.private_download_url(fileKey, "", {
    resource_type: "raw",
    type: "private",
    attachment: true,
    expires_at: Math.round(Date.now() / 1000) + 5 * 60,
  });
}

export async function deleteStoredFile(fileKey: string) {
  if (!configured || !fileKey) return;
  await cloudinary.uploader
    .destroy(fileKey, { resource_type: "raw", type: "private", invalidate: true })
    .catch(() => undefined);
}

export async function uploadBuffer(buffer: Buffer, fileName: string, sellerId: string) {
  ensureConfigured();
  return new Promise<{ fileKey: string; bytes: number }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: "raw",
        type: "private",
        folder: `${FOLDER}/${sellerId}`,
        public_id: fileName.replace(/[^\w.-]+/g, "-"),
        overwrite: true,
      },
      (error, result) => {
        if (error || !result) return reject(error ?? new Error("Upload failed"));
        resolve({ fileKey: result.public_id, bytes: result.bytes });
      },
    );
    stream.end(buffer);
  });
}
