import { Schema, model, Types } from "mongoose";

export type DeviceOwnerType = "user" | "customer";
export type DevicePlatform = "ios" | "android";

export interface DeviceDoc {
  ownerType: DeviceOwnerType;
  ownerId: Types.ObjectId;
  platform: DevicePlatform;
  token: string;
  createdAt: Date;
}

const deviceSchema = new Schema<DeviceDoc>(
  {
    ownerType: { type: String, enum: ["user", "customer"], required: true },
    ownerId: { type: Schema.Types.ObjectId, required: true },
    platform: { type: String, enum: ["ios", "android"], required: true },
    token: { type: String, required: true, unique: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

deviceSchema.index({ ownerType: 1, ownerId: 1 });

export const Device = model<DeviceDoc>("Device", deviceSchema);
