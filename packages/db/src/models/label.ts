import { Schema, model, Types } from "mongoose";

export const LABEL_COLOR_NAMES = ["gray", "red", "orange", "yellow", "green", "blue", "purple", "pink"] as const;
export type LabelColor = (typeof LABEL_COLOR_NAMES)[number];

/** A tag an account's team puts on its conversations ("Nuevo cliente", "Pago pendiente"). The customer never sees it. */
export interface LabelDoc {
  accountId: Types.ObjectId;
  name: string;
  color: LabelColor;
  createdAt: Date;
}

const labelSchema = new Schema<LabelDoc>(
  {
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    name: { type: String, required: true },
    color: { type: String, enum: LABEL_COLOR_NAMES, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
labelSchema.index({ accountId: 1, name: 1 }, { unique: true });

export const Label = model<LabelDoc>("Label", labelSchema);
