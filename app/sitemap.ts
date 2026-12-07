import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/supabase";
export default function sitemap():MetadataRoute.Sitemap {
  return ["/","/policy/privacy","/policy/booking"].map(path=>({url:appUrl()+path}));
}
