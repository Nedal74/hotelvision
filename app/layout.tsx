import type { Metadata } from "next";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "@fontsource-variable/inter";
import { photos,seoTitle,seoDescription } from "@/lib/brand";
import { appUrl } from "@/lib/supabase";
import "./globals.css";
export const metadata:Metadata={
 metadataBase:new URL(appUrl()),title:seoTitle,description:seoDescription,
 openGraph:{title:seoTitle,description:seoDescription,url:"/",locale:"ar_SA",type:"website",
   images:[{url:photos.lobby.src,width:720,height:960,alt:photos.lobby.alt}]},
 alternates:{canonical:"/"}
};
export default function RootLayout({children}:{children:React.ReactNode}) {
 return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
