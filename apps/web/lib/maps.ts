import type { MessageLocation } from "@messages/shared-types";

/** Where it is on a map that opens in another tab. Nothing is loaded from the map's site until then. */
export function mapUrl({ latitude, longitude }: Pick<MessageLocation, "latitude" | "longitude">): string {
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;
}
