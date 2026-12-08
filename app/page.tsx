import Image from "next/image";
import { Armchair, Building2, Coffee, ConciergeBell, MapPin, Phone, Sparkles, Wifi } from "lucide-react";
import { Gallery, Hero } from "@/components/Carousels";
import { BookingExperience } from "@/components/BookingExperience";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ContactLink } from "@/components/ContactLink";
import { description, photos, whatsappLink } from "@/lib/brand";
import { publicData } from "@/lib/data";
import { todayRiyadh } from "@/lib/dates";
import { appUrl } from "@/lib/supabase";

export const dynamic="force-dynamic";
const services=[
  [Wifi,"إنترنت"],[Sparkles,"تنظيف دوري"],[ConciergeBell,"استقبال"],
  [Coffee,"ضيافة"],[Armchair,"أثاث حديث"],[MapPin,"سهولة الوصول للخدمات"]
] as const;

export default async function Home() {
 const {settings,rooms,ready}=await publicData();
 const whatsapp=whatsappLink(settings.whatsapp);
 const about=<section className="section about-section" aria-labelledby="about-title">
   <div className="shell about-grid">
     <div className="about-content"><p className="eyebrow"><span/>عن الفندق</p>
       <h2 id="about-title">أهلًا بك في<br/>أجنحة الرؤية للوحدات السكنية</h2>
       <p>تقدم أجنحة الرؤية للوحدات السكنية تجربة إقامة مريحة في حي النهضة بالرياض، من خلال شقق مخدومة بتصاميم عصرية وأثاث حديث وخدمات تلبي احتياجات النزلاء، مع موقع يسهّل الوصول إلى مختلف الخدمات.</p>
       <a href="#rooms" className="text-link">تعرّف على خيارات الإقامة</a>
     </div>
     <figure className="about-photo"><Image src={photos.reception.src} alt={photos.reception.alt} fill sizes="(max-width: 800px) 92vw, 50vw" style={{objectPosition:photos.reception.position}}/><figcaption><MapPin size={17}/>حي النهضة، الرياض</figcaption></figure>
   </div>
 </section>;
 const hotelServices=<><section id="services" className="section services-section">
   <div className="shell"><div className="center-heading"><p className="eyebrow"><span/>خدماتنا<span/></p><h2>خدمات توفر لك الراحة</h2></div>
   <ul className="service-grid">{services.map(([Icon,label])=><li key={label}><Icon strokeWidth={1.5} size={29}/><span>{label}</span></li>)}</ul></div>
 </section><Gallery/></>;
 const schema={"@context":"https://schema.org","@type":"LodgingBusiness",name:settings.hotel_name,alternateName:"Roya Hotel",
   description,url:appUrl(),telephone:settings.phone,image:new URL(photos.lobby.src,appUrl()).href,hasMap:settings.map_url,
   address:{"@type":"PostalAddress",streetAddress:settings.address,addressLocality:"Riyadh",addressCountry:"SA"}};
 return <>
  <Header name={settings.hotel_name} phone={settings.phone}/>
  <main id="main">
    <Hero whatsapp={whatsapp}/>
    <BookingExperience rooms={rooms} today={todayRiyadh()} taxBasis={settings.tax_configuration.basis_points} ready={ready}
      whatsapp={whatsapp} between={about} afterRooms={hotelServices}/>
    <section id="location" className="section location-section">
      <div className="shell location-grid">
        <div><p className="eyebrow"><span/>العنوان</p><h2>موقعنا في الرياض</h2><p>{settings.address}</p>
          <div className="location-actions"><a className="button" href={settings.map_url} target="_blank" rel="noopener noreferrer"><MapPin size={18}/>احصل على الاتجاهات</a>
           <ContactLink href={"tel:"+settings.phone} className="button button-quiet"><Phone size={17}/>اتصل بالفندق</ContactLink></div>
        </div>
        <a className="location-photo" href={settings.map_url} target="_blank" rel="noopener noreferrer">
          <Image fill src={photos.lobby.src} alt={photos.lobby.alt} sizes="(max-width: 800px) 95vw, 50vw" style={{objectPosition:photos.lobby.position}}/>
          <span><Building2 size={22}/>{settings.hotel_name} · الرياض</span>
        </a>
      </div>
    </section>
  </main>
  <Footer settings={settings}/>
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
 </>;
}
