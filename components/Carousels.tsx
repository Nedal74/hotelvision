"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, MessageCircle, X } from "lucide-react";
import { A11y, Autoplay, EffectFade } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import "swiper/css";
import "swiper/css/effect-fade";
import { gallery, heroPhotos } from "@/lib/brand";
import { ContactLink } from "./ContactLink";

function useMotion() {
  const [allowed,setAllowed]=useState(false);
  useEffect(()=>{
    const query=window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync=()=>setAllowed(!query.matches);
    sync();
    query.addEventListener("change",sync);
    return ()=>query.removeEventListener("change",sync);
  },[]);
  return allowed;
}
export function Hero({whatsapp}:{whatsapp:string}) {
  const swiper=useRef<SwiperInstance|null>(null);
  const [active,setActive]=useState(0);
  const motion=useMotion();
  useEffect(()=>{
    if (motion) swiper.current?.autoplay.start();
    else swiper.current?.autoplay.stop();
  },[motion]);
  return <section className="hero" id="home" aria-label="أجنحة الرؤية للوحدات السكنية">
    <Swiper className="hero-swiper" modules={[EffectFade,Autoplay,A11y]} onSwiper={s=>{swiper.current=s;if(!motion)s.autoplay.stop();}}
      onSlideChange={s=>setActive(s.realIndex)} loop effect="fade" fadeEffect={{crossFade:true}} autoplay={{delay:5000,disableOnInteraction:true,pauseOnMouseEnter:true}} speed={motion?700:0}>
      {heroPhotos.map((p,i)=><SwiperSlide key={p.src}><Image fill src={p.src} alt={p.alt} sizes="100vw" preload={i===0}
        style={{objectPosition:p.position}}/></SwiperSlide>)}
    </Swiper>
    <div className="hero-shade"/>
    <div className="shell hero-content">
      <p className="eyebrow"><span/>أجنحة الرؤية للوحدات السكنية</p>
      <h1>إقامة مريحة<br/>في قلب الرياض</h1>
      <p className="hero-description">استمتع بإقامة تجمع بين الراحة والخصوصية والخدمات المتكاملة في حي النهضة بالرياض.</p>
      <div className="hero-actions">
        <a href="#booking" className="button">احجز إقامتك الآن</a>
        <ContactLink href={whatsapp} className="button button-outline"><MessageCircle size={19}/>تواصل عبر واتساب</ContactLink>
      </div>
    </div>
    <div className="shell hero-controls">
      <div className="slide-dots" aria-label="شرائح الصور">
        {heroPhotos.map((p,i)=><button type="button" key={p.src} aria-label={p.label} aria-current={active===i?"true":undefined}
          onClick={()=>{swiper.current?.autoplay.stop();swiper.current?.slideToLoop(i);}}/>)}
      </div>
      <div className="slide-arrows">
        <button type="button" className="icon-button" aria-label="الصورة السابقة" onClick={()=>{swiper.current?.autoplay.stop();swiper.current?.slidePrev();}}><ChevronRight/></button>
        <button type="button" className="icon-button" aria-label="الصورة التالية" onClick={()=>{swiper.current?.autoplay.stop();swiper.current?.slideNext();}}><ChevronLeft/></button>
      </div>
    </div>
  </section>;
}
export function Gallery() {
  const swiper=useRef<SwiperInstance|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const [selected,setSelected]=useState(0);
  const motion=useMotion();
  useEffect(()=>{
    if (motion) swiper.current?.autoplay.start();
    else swiper.current?.autoplay.stop();
  },[motion]);
  const move=(step:number)=>setSelected(current=>(current+step+gallery.length)%gallery.length);
  return <section className="section gallery-section" id="gallery">
    <div className="shell">
      <div className="section-top"><div><p className="eyebrow"><span/>معرض الصور</p><h2>جولة داخل أجنحة الرؤية للوحدات السكنية</h2></div>
        <div className="slide-arrows dark">
          <button type="button" className="icon-button" aria-label="الصورة السابقة" onClick={()=>{swiper.current?.autoplay.stop();swiper.current?.slidePrev();}}><ChevronRight/></button>
          <button type="button" className="icon-button" aria-label="الصورة التالية" onClick={()=>{swiper.current?.autoplay.stop();swiper.current?.slideNext();}}><ChevronLeft/></button>
        </div>
      </div>
      <Swiper modules={[Autoplay,A11y]} onSwiper={s=>{swiper.current=s;if(!motion)s.autoplay.stop();}} loop
        slidesPerView={1.18} spaceBetween={14} breakpoints={{640:{slidesPerView:2.2,spaceBetween:20},1000:{slidesPerView:3,spaceBetween:24}}}
        autoplay={{delay:4200,disableOnInteraction:true,pauseOnMouseEnter:true}} speed={motion?550:0}>
        {gallery.map((p,i)=><SwiperSlide key={p.src}>
          <button type="button" className="gallery-tile" onClick={()=>{setSelected(i);swiper.current?.autoplay.stop();dialog.current?.showModal();}} aria-label={"تكبير صورة "+p.label}>
            <Image fill src={p.src} alt={p.alt} sizes="(max-width: 640px) 85vw, (max-width: 1000px) 45vw, 33vw" style={{objectPosition:p.position}}/>
            <span>{p.label}<Expand size={18}/></span>
          </button>
        </SwiperSlide>)}
      </Swiper>
    </div>
    <dialog ref={dialog} className="lightbox" aria-label="عرض الصور" onKeyDown={e=>{
      if(e.key==="ArrowRight") move(-1);
      if(e.key==="ArrowLeft") move(1);
    }} onClick={e=>{if(e.target===e.currentTarget) dialog.current?.close();}}>
      <button className="icon-button lightbox-close" type="button" aria-label="إغلاق" onClick={()=>dialog.current?.close()}><X/></button>
      <div className="lightbox-content">
        <button className="icon-button" type="button" aria-label="الصورة السابقة" onClick={()=>move(-1)}><ChevronRight/></button>
        <figure><Image src={gallery[selected].src} alt={gallery[selected].alt} width={720} height={gallery[selected].height}/><figcaption>{gallery[selected].label}</figcaption></figure>
        <button className="icon-button" type="button" aria-label="الصورة التالية" onClick={()=>move(1)}><ChevronLeft/></button>
      </div>
    </dialog>
  </section>;
}
