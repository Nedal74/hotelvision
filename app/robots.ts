import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/supabase";
export default function robots():MetadataRoute.Robots {
  return {rules:{userAgent:"*",allow:"/",disallow:["/admin","/api","/booking","/payment"]},sitemap:appUrl()+"/sitemap.xml"};
}
