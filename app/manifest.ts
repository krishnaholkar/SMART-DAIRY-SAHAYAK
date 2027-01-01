import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Smart Dairy Manager",
    short_name: "Smart Dairy",
    description: "किसान की मेहनत, अब डिजिटल हिसाब के साथ।",
    start_url: "/farmer/dashboard",
    display: "standalone",
    background_color: "#f5f8f5",
    theme_color: "#176b43",
    lang: "hi",
    orientation: "portrait"
  };
}
