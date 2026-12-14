import { Schema, model, Types } from "mongoose";

/** A set of stickers an organization made for its conversations. */
export interface StickerPackDoc {
  organizationId: Types.ObjectId;
  name: string;
  createdAt: Date;
}

const stickerPackSchema = new Schema<StickerPackDoc>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    name: { type: String, required: true, maxlength: 60 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
stickerPackSchema.index({ organizationId: 1, createdAt: 1 });

export const StickerPack = model<StickerPackDoc>("StickerPack", stickerPackSchema);

export interface StickerDoc {
  packId: Types.ObjectId;
  organizationId: Types.ObjectId;
  s3Key: string;
  /** Read aloud by screen readers. */
  label: string;
  animated: boolean;
  /** No longer offered. The image is kept for the messages that already carry it. */
  removedAt?: Date;
  /** Taken down by a platform admin: its image is not shown anywhere any more. */
  blockedAt?: Date;
  blockedBy?: Types.ObjectId;
  createdAt: Date;
}

const stickerSchema = new Schema<StickerDoc>(
  {
    packId: { type: Schema.Types.ObjectId, ref: "StickerPack", required: true },
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    s3Key: { type: String, required: true },
    label: { type: String, required: true, maxlength: 60 },
    animated: { type: Boolean, default: false },
    removedAt: { type: Date },
    blockedAt: { type: Date },
    blockedBy: { type: Schema.Types.ObjectId, ref: "Admin" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
stickerSchema.index({ packId: 1, createdAt: 1 });

export const Sticker = model<StickerDoc>("Sticker", stickerSchema);

export interface StickerFavoriteDoc {
  ownerType: "user" | "customer";
  ownerId: Types.ObjectId;
  /** As in `MessageStickerDoc`. */
  stickerId: string;
  createdAt: Date;
}

const stickerFavoriteSchema = new Schema<StickerFavoriteDoc>(
  {
    ownerType: { type: String, enum: ["user", "customer"], required: true },
    ownerId: { type: Schema.Types.ObjectId, required: true },
    stickerId: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
stickerFavoriteSchema.index({ ownerId: 1, ownerType: 1, stickerId: 1 }, { unique: true });

export const StickerFavorite = model<StickerFavoriteDoc>("StickerFavorite", stickerFavoriteSchema);
