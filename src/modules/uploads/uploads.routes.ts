import { Router } from "express";
import multer from "multer";
import { MAX_IMAGE_SIZE } from "../../config/constants.js";
import { uploadToImgbb } from "../../lib/imgbb.js";
import { createUploadSignature } from "../../lib/storage.js";
import { currentUser, verifySeller, verifyToken } from "../../middleware/auth.js";
import { ApiError } from "../../utils/api-error.js";

export const uploadsRouter = Router();

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_SIZE, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (IMAGE_TYPES.includes(file.mimetype)) callback(null, true);
    else callback(ApiError.badRequest("Only JPG, PNG, WEBP or GIF images are allowed."));
  },
});

// Registration needs a photo before an account exists, so this route accepts guests too.
uploadsRouter.post("/image", imageUpload.single("image"), async (request, response) => {
  if (!request.file) throw ApiError.badRequest("Choose an image to upload.");
  const url = await uploadToImgbb(request.file.buffer, request.file.originalname);
  response.status(201).json({ data: { url } });
});

// Signed parameters for a direct, private upload of a product file.
uploadsRouter.post("/product-file/signature", verifyToken, verifySeller, (request, response) => {
  response.json({ data: createUploadSignature(currentUser(request).id) });
});
