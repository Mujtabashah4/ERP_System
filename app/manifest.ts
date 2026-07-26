import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RK Engineering ERP",
    short_name: "RK ERP",
    description: "Business management system for RK Engineering — people, money, products, and bookings, all in one place.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f7faf8",
    theme_color: "#1a5c3a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
