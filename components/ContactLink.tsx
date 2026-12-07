"use client";
import { track } from "@/lib/analytics";
export function ContactLink({href,children,className,label}:{href:string;children:React.ReactNode;className?:string;label?:string}) {
  const phone=href.startsWith("tel:");
  return <a href={href} className={className} aria-label={label} target={phone?undefined:"_blank"}
    rel={phone?undefined:"noopener noreferrer"} onClick={()=>track(phone?"phone_click":"whatsapp_click")}>{children}</a>;
}
