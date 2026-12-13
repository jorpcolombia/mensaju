import { APP_NAME } from "@messages/shared-types";
import type { MetadataRoute } from "next";

/** Lets phones install the web app with its own icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: "Mensajes entre organizaciones verificadas y sus clientes.",
    lang: "es",
    start_url: "/",
    display: "standalone",
    background_color: "#edf3f1",
    theme_color: "#0f3d3e",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
