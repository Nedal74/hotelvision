import Link from "next/link";
import { CalendarDays, MapPin, MessageCircle, Phone } from "lucide-react";
import { description, navigation, whatsappLink, type Hotel } from "@/lib/brand";
import { ContactLink } from "./ContactLink";
import { Brand } from "./Brand";
export function PublicActions({settings}:{settings:Hotel}) {
 return <>
   <ContactLink href={whatsappLink(settings.whatsapp)} className="floating-wa" label="تواصل عبر واتساب"><MessageCircle size={25}/></ContactLink>
   <div className="sticky-book"><Link className="button" href="/#booking"><CalendarDays size={17}/>احجز الآن</Link></div>
 </>;
}
export function Footer({settings}:{settings:Hotel}) {
 return <><footer className="site-footer">
  <div className="shell footer-grid">
   <div><Brand name={settings.hotel_name}/><p>{description}</p></div>
   <div><h2>روابط سريعة</h2><ul>{navigation.map(([label,id])=><li key={id}><a href={"/#"+id}>{label}</a></li>)}</ul></div>
   <div><h2>تواصل معنا</h2><ul>
    <li><ContactLink href={"tel:"+settings.phone}><Phone size={17}/><bdi>{settings.phone}</bdi></ContactLink></li>
    <li><ContactLink href={whatsappLink(settings.whatsapp)}><MessageCircle size={17}/>واتساب</ContactLink></li>
    <li><MapPin size={17}/>{settings.address}</li>
   </ul></div>
  </div>
  <div className="shell footer-bottom"><span>© {new Date().getFullYear()} {settings.hotel_name}. جميع الحقوق محفوظة.</span>
   <span><Link href="/policy/privacy">سياسة الخصوصية</Link><Link href="/policy/booking">سياسة الحجز والإلغاء</Link></span></div>
 </footer><PublicActions settings={settings}/></>;
}
