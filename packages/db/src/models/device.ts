import { Schema, model, Types } from "mongoose";

export type DeviceOwnerType = "user" | "customer";
export type DevicePlatform = "ios" | "android" | "web";

export interface DeviceDoc {
  ownerType: DeviceOwnerType;
  ownerId: Types.ObjectId;
  platform: DevicePlatform;
  /** For a browser, the address its push service gave it. */
  token: string;
  /** Browsers only: what notifications for it are encrypted with. */
  keys?: { p256dh: string; auth: string };
  createdAt: Date;
}

const deviceSchema = new Schema<DeviceDoc>(
  {
    ownerType: { type: String, enum: ["user", "customer"], required: true },
    ownerId: { type: Schema.Types.ObjectId, required: true },
    platform: { type: String, enum: ["ios", "android", "web"], required: true },
    token: { type: String, required: true, unique: true },
    keys: { type: new Schema({ p256dh: { type: String }, auth: { type: String } }, { _id: false }) },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

deviceSchema.index({ ownerType: 1, ownerId: 1 });

export const Device = model<DeviceDoc>("Device", deviceSchema);
