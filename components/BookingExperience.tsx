"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";
import { BedDouble, CalendarDays, ChevronDown, Check, CircleAlert, LockKeyhole, MessageCircle } from "lucide-react";
import { type Room, neutralRoomPhotos } from "@/lib/brand";
import { displayDate, calculate, nextDate, nightsBetween, sar } from "@/lib/dates";
import { track } from "@/lib/analytics";
import { ContactLink } from "./ContactLink";

type Quote={room:string;nightly:number;nights:number;subtotal:number;tax:number;total:number;checkIn:string;checkOut:string;online?:boolean;test?:boolean};
async function post<T>(url:string,body:unknown):Promise<T> {
  const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const data=await response.json();
  if (!response.ok) throw new Error(data.error || "تعذر إرسال الطلب.");
  return data as T;
}
export function BookingExperience({rooms,today,taxBasis,ready,whatsapp,between,afterRooms}:{rooms:Room[];today:string;taxBasis:number;ready:boolean;whatsapp:string;between:React.ReactNode;afterRooms:React.ReactNode}) {
  const router=useRouter();
  const [roomId,setRoom]=useState(rooms[0]?.id ?? "");
  const [checkIn,setIn]=useState("");
  const [checkOut,setOut]=useState("");
  const [quote,setQuote]=useState<Quote|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [guest,setGuest]=useState({name:"",email:"",phone:""});
  const requestKey=useRef<{id:string;payload:string}|null>(null);
  const room=rooms.find(r=>r.id===roomId);
  const nights=nightsBetween(checkIn,checkOut);
  const estimated=room && nights>=1 && nights<=90 ? {
    room:room.name_ar,nightly:room.price_per_night,nights,checkIn,checkOut,
    ...calculate(room.price_per_night,nights,taxBasis)
  } : null;
  const summary=quote ?? estimated;
  function reset() { setQuote(null);setError(""); }
  function choose(id:string) { setRoom(id);reset();const selected=rooms.find(r=>r.id===id);if(selected) track("select_room",{room:selected.slug}); }
  function arrival(value:string) { setIn(value);if(checkOut<=value)setOut("");reset(); }
  function departure(value:string) { setOut(value);reset(); }
  function fields(prefix:string) {
    return <>
      <label htmlFor={prefix+"room"}><span><BedDouble size={17}/>نوع الغرفة</span><span className="select-wrap">
        <select id={prefix+"room"} required value={roomId} onChange={e=>choose(e.target.value)} disabled={busy || !rooms.length}>
          <option value="" disabled>اختر نوع الغرفة</option>{rooms.map(r=><option value={r.id} key={r.id}>{r.name_ar}</option>)}
        </select><ChevronDown size={15}/></span></label>
      <label htmlFor={prefix+"in"}><span><CalendarDays size={17}/>تاريخ الوصول</span><input id={prefix+"in"} type="date" min={today} value={checkIn} onChange={e=>arrival(e.target.value)} required disabled={busy}/></label>
      <label htmlFor={prefix+"out"}><span><CalendarDays size={17}/>تاريخ المغادرة</span><input id={prefix+"out"} type="date" min={nextDate(checkIn || today)} value={checkOut} onChange={e=>departure(e.target.value)} required disabled={busy}/></label>
    </>;
  }
  async function verify() {
    setBusy(true);setError("");
    try {
      const result=await post<Quote>("/api/bookings/quote",{roomId,checkIn,checkOut});
      setQuote(result);
      track("begin_booking",{room:room?.slug,value:result.total/100,currency:"SAR"});
    } catch(e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quote) { await verify(); return; }
    const form=new FormData(event.currentTarget);
    const payload={roomId,checkIn,checkOut,name:form.get("name"),email:form.get("email"),phone:form.get("phone"),expectedTotal:quote.total};
    const serialized=JSON.stringify(payload);
    if(requestKey.current?.payload!==serialized) requestKey.current={payload:serialized,id:crypto.randomUUID()};
    setBusy(true);setError("");
    try {
      const result=await post<{reference:string;token:string;online:boolean}>("/api/bookings/create",{...payload,requestId:requestKey.current.id});
      track("submit_booking",{room:room?.slug,value:quote.total/100,currency:"SAR"});
      const confirmation="/booking/confirmation?"+new URLSearchParams({reference:result.reference,token:result.token});
      if (result.online) {
        try {
          const gateway=await post<{url:string}>("/api/payments/create",{reference:result.reference,token:result.token});
          track("begin_checkout",{value:quote.total/100,currency:"SAR"});
          window.location.assign(gateway.url);
          return;
        } catch { /* The confirmation page allows retrying the existing attempt. */ }
      }
      router.push(confirmation);
    } catch(e) { setQuote(null);setError((e as Error).message); }
    finally { setBusy(false); }
  }

  return <>
    <div className="shell quick-position">
      <form className="quick-book" onSubmit={e=>{e.preventDefault();document.querySelector("#booking")?.scrollIntoView();if(ready)void verify();}}>
        {fields("quick-")}
        <button className="button" type="submit" disabled={busy||!rooms.length}>تحقق من التوفر</button>
      </form>
    </div>
    {between}
    <section className="section rooms-section" id="rooms">
      <div className="shell">
        <div className="center-heading"><p className="eyebrow"><span/>الغرف والشقق<span/></p><h2>اختر إقامتك المناسبة</h2></div>
        {rooms.length?<div className="room-grid">{rooms.map((r,i)=>{
          const p=neutralRoomPhotos[i%neutralRoomPhotos.length];
          return <article className="room-card" key={r.id}>
            <div className="room-photo"><Image fill src={r.image_url?.startsWith("/images/hotel/")?r.image_url:p.src} alt={r.image_url?"صورة من الفندق":p.alt}
              sizes="(max-width: 680px) 94vw, (max-width: 1000px) 50vw, 33vw" style={{objectPosition:p.position}}/>
              {!r.image_url && <small>صورة من الفندق</small>}</div>
            <div className="room-content"><div className="room-status"><i/>{r.availability}</div>
              <h3>{r.name_ar}</h3><p>{r.description_ar}</p>
              <div className="room-bottom"><span><strong>{sar(r.price_per_night)}</strong> ر.س <small> / الليلة</small></span>
                <a href="#booking" className="button button-quiet" onClick={()=>{track("view_room",{room:r.slug});choose(r.id);}}>احجز الآن</a>
              </div>
            </div>
          </article>;
        })}</div>:<p className="notice">تواصل مع الفندق للاستفسار عن الغرف والأسعار المتاحة.</p>}
      </div>
    </section>
    {afterRooms}
    <section id="booking" className="section booking-section">
      <div className="shell">
        <div className="center-heading"><p className="eyebrow"><span/>الحجز المباشر<span/></p><h2>احجز إقامتك مباشرة</h2>
          <p>اختر نوع الغرفة وتاريخ إقامتك وأكمل بيانات الحجز بسهولة.</p></div>
        <div className="booking-layout">
          <form className="booking-form" onSubmit={submit}>
            <h3>{quote?"بيانات الضيف":"تفاصيل الإقامة"}</h3>
            <div className="select-fields">{fields("full-")}</div>
            {quote && <div className="guest-fields">
              <label htmlFor="guest-name"><span>الاسم الكامل</span><input minLength={2} maxLength={100} id="guest-name" name="name" value={guest.name} onChange={e=>setGuest({...guest,name:e.target.value})} autoComplete="name" required placeholder="الاسم كما يظهر في الهوية"/></label>
              <label htmlFor="guest-email"><span>البريد الإلكتروني</span><input type="email" id="guest-email" name="email" value={guest.email} onChange={e=>setGuest({...guest,email:e.target.value})} autoComplete="email" maxLength={254} dir="ltr" required placeholder="name@example.com"/></label>
              <label htmlFor="guest-phone"><span>رقم الجوال</span><input type="tel" id="guest-phone" name="phone" value={guest.phone} onChange={e=>setGuest({...guest,phone:e.target.value})} autoComplete="tel" maxLength={32} dir="ltr" required placeholder="05XXXXXXXX"/></label>
            </div>}
            <div aria-live="polite">{error&&<p className="error"><CircleAlert size={18}/>{error}</p>}</div>
            {quote?.test && <p className="notice">وضع الاختبار. لن يتم خصم أي مبلغ حقيقي.</p>}
            <button className="button form-submit" disabled={busy||!ready||!rooms.length} type="submit">
              {busy?"يرجى الانتظار…":quote ? quote.online?"المتابعة إلى الدفع":"إرسال طلب الحجز":"تحقق من التوفر"}
            </button>
            {!ready && <p className="notice">للحجز، يرجى التواصل مع الفندق عبر واتساب في الوقت الحالي.</p>}
            <p className="privacy"><LockKeyhole size={15}/><span>تُستخدم بياناتك لمعالجة الحجز والتواصل بشأنه. <Link href="/policy/privacy">سياسة الخصوصية</Link></span></p>
          </form>
          <aside className="summary" aria-label="ملخص الحجز">
            <h3>ملخص الإقامة</h3>
            {summary ? <>
              <p className="summary-room">{summary.room}</p>
              <dl><div><dt>الوصول</dt><dd>{displayDate(summary.checkIn)}</dd></div>
                <div><dt>المغادرة</dt><dd>{displayDate(summary.checkOut)}</dd></div>
                <div><dt>عدد الليالي</dt><dd>{summary.nights}</dd></div>
                <div><dt>سعر الليلة</dt><dd>{sar(summary.nightly)} ر.س</dd></div>
                <div><dt>المجموع الفرعي</dt><dd>{sar(summary.subtotal)} ر.س</dd></div>
                {taxBasis>0 || summary.tax>0 ? <div><dt>الضرائب</dt><dd>{sar(summary.tax)} ر.س</dd></div>:null}
                <div className="summary-total"><dt>{quote?"الإجمالي":"الإجمالي التقديري"}</dt><dd>{sar(summary.total)} ر.س</dd></div>
              </dl>
              {quote&&<p className="quote-note"><Check size={16}/>{quote.online?"تم التحقق من السعر والتوفر":"تم التحقق من السعر. يؤكد الفندق الحجز بعد استلام الطلب."}</p>}
            </> : <p className="summary-empty">حدد الغرفة وتواريخ الإقامة لعرض السعر.</p>}
            <ContactLink className="summary-contact" href={whatsapp}><MessageCircle size={18}/>تحتاج مساعدة؟ تواصل معنا</ContactLink>
          </aside>
        </div>
      </div>
    </section>
  </>;
}

export type BookingProps=React.ComponentProps<typeof BookingExperience>;
