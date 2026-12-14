import { Schema, model } from "mongoose";

/** Values the service makes for itself once per environment, by name. */
export interface SettingDoc {
  _id: string;
  value: unknown;
}

const settingSchema = new Schema<SettingDoc>({
  _id: { type: String, required: true },
  value: { type: Schema.Types.Mixed, required: true },
});

export const Setting = model<SettingDoc>("Setting", settingSchema);
