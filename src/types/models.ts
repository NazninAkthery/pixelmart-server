import type { ObjectId } from "mongodb";
import type { Role } from "../middleware/auth.js";

export type ProductStatus = "pending" | "approved" | "rejected" | "archived";
export type ApplicationStatus = "pending" | "approved" | "rejected";
export type PaymentStatus = "unpaid" | "paid" | "failed" | "cancelled";
export type OrderStatus = "pending" | "completed" | "cancelled";

export interface SellerApplication {
  storeName: string;
  storeDescription: string;
  specialty: string;
  portfolioUrl: string;
  phone: string;
  country: string;
  status: ApplicationStatus;
  rejectionReason?: string;
  submittedAt: Date;
  reviewedAt?: Date;
}

export interface UserDoc {
  _id: ObjectId;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  role: Role;
  status: "active" | "blocked";
  phone?: string;
  bio?: string;
  sellerApplication?: SellerApplication;
  wishlist?: ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CategoryDoc {
  _id: ObjectId;
  name: string;
  slug: string;
  description: string;
  icon: string;
  isActive: boolean;
  createdAt: Date;
}

export interface ProductDoc {
  _id: ObjectId;
  name: string;
  slug: string;
  categoryId: ObjectId;
  categoryName: string;
  categorySlug: string;
  sellerId: ObjectId;
  sellerName: string;
  shortDescription: string;
  description: string;
  thumbnail: string;
  previewImages: string[];
  /** Private storage identifier of the downloadable file. Never sent to clients. */
  fileKey: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  software: string[];
  price: number;
  discountPrice: number | null;
  /** discountPrice when set, otherwise price. Stored so price filters and sorts can use an index. */
  effectivePrice: number;
  tags: string[];
  status: ProductStatus;
  rejectionReason?: string;
  totalSales: number;
  avgRating: number;
  reviewCount: number;
  version: number;
  changelog?: string;
  fileUpdatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderItem {
  productId: ObjectId;
  sellerId: ObjectId;
  sellerName: string;
  name: string;
  thumbnail: string;
  price: number;
  finalPrice: number;
  quantity: number;
  lastDownloadedAt?: Date;
  downloadCount: number;
}

export interface OrderDoc {
  _id: ObjectId;
  orderNumber: string;
  buyerId: ObjectId;
  buyerName: string;
  buyerEmail: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  total: number;
  currency: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  stripeSessionId?: string;
  transactionId?: string;
  createdAt: Date;
  paidAt?: Date;
  updatedAt: Date;
}

export interface PaymentDoc {
  _id: ObjectId;
  transactionId: string;
  orderId: ObjectId;
  orderNumber: string;
  buyerId: ObjectId;
  buyerName: string;
  buyerEmail: string;
  gateway: "stripe";
  amount: number;
  currency: string;
  status: "succeeded" | "failed";
  validatedAt: Date;
  validation: {
    sessionId: string;
    paymentIntentId: string;
    gatewayStatus: string;
    paymentMethod: string;
    cardBrand?: string;
    cardLast4?: string;
    livemode: boolean;
  };
}

export interface ReviewDoc {
  _id: ObjectId;
  productId: ObjectId;
  productName: string;
  sellerId: ObjectId;
  buyerId: ObjectId;
  buyerName: string;
  buyerImage: string;
  orderId: ObjectId;
  rating: number;
  comment: string;
  status: "visible" | "removed";
  moderationReason?: string;
  createdAt: Date;
  updatedAt: Date;
}
