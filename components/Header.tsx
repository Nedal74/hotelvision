"use client";
import Link from "next/link";
import { Menu, CalendarDays, Phone, X } from "lucide-react";
import { useState } from "react";
import { navigation } from "@/lib/brand";
import { Brand } from "./Brand";
import { ContactLink } from "./ContactLink";
export function Header({name,phone}:{name:string;phone:string}) {
  const [open,setOpen]=useState(false);
  return <header className="site-header">
    <div className="shell header-inner">
      <Brand name={name}/>
      <nav aria-label="القائمة الرئيسية" className={open?"main-nav open":"main-nav"}>
        {navigation.map(([label,id])=><a key={id} onClick={()=>setOpen(false)} href={"/#"+id}>{label}</a>)}
        <Link className="button menu-book" onClick={()=>setOpen(false)} href="/#booking">احجز الآن</Link>
      </nav>
      <div className="header-actions">
        <ContactLink className="header-phone" href={"tel:"+phone} label="اتصل بالفندق"><Phone size={19}/></ContactLink>
        <Link className="button header-book" href="/#booking"><CalendarDays size={17}/>احجز الآن</Link>
        <button className="icon-button mobile-menu" type="button" aria-expanded={open} aria-label={open?"إغلاق القائمة":"فتح القائمة"} onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
      </div>
    </div>
  </header>;
}
