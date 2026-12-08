import { Brand } from "@/components/Brand";
import { changeBooking, editRoom, editSettings, logout } from "./actions";
import { requireAdmin } from "@/lib/admin";
import { one, settingColumns } from "@/lib/data";
import { hotel, type Hotel, bookingLabels, paymentLabels, whatsappLink } from "@/lib/brand";
import { displayDate, sar } from "@/lib/dates";
import { paymentConfig } from "@/lib/payments/config";
import type { Search } from "@/components/BookingResult";

export const dynamic="force-dynamic";
export const metadata={title:"إدارة أجنحة الرؤية للوحدات السكنية",robots:{index:false,follow:false}};
const bookingColumns="id,reference,guest_name,guest_email,guest_phone,check_in,check_out,nights,total_amount,nightly_price_snapshot,subtotal,tax_amount,booking_status,payment_status,hold_expires_at,created_at,rooms(name_ar)";
const statusKeys=Object.keys(bookingLabels);
const labels:Record<string,string>={
 unavailable:"المخزون المتاح لا يكفي لتأكيد الحجز.",
 committed:"المخزون الجديد أقل من عدد الوحدات المحجوزة.",
 invalid:"تعذر الحفظ. راجع البيانات وحالة الحجز.",
 inventory:"أضف مخزونًا متاحًا لنوع غرفة نشط قبل تفعيل الدفع.",
 payment:"يتطلب تفعيل الدفع مزودًا موثقًا ومهيأً."
};
function countFormat(n:number|null) {return new Intl.NumberFormat("ar-SA",{numberingSystem:"latn"}).format(n??0);}

export default async function AdminPage({searchParams}:{searchParams:Search}) {
 const {db}=await requireAdmin();
 const query=await searchParams;
 const tab=query.tab==="rooms"||query.tab==="settings"?query.tab:"bookings";
 const search=typeof query.q==="string"?query.q.trim().slice(0,90):"";
 const safeSearch=search.replace(/[^\p{L}\p{M}\d @.+\-]/gu,"");
 const status=typeof query.status==="string"&&statusKeys.includes(query.status)?query.status:"";
 const page=Math.max(1,Math.min(100000,Math.trunc(Number(query.page)||1)));
 const tabLink=(key:string)=>key==="bookings"?"/admin":"/admin?tab="+key;
 const counts=await Promise.all([
  db.from("bookings").select("id",{head:true,count:"exact"}),
  db.from("bookings").select("id",{head:true,count:"exact"}).or("booking_status.in.(pending_confirmation,manual_review),and(booking_status.eq.pending_payment,hold_expires_at.gt."+new Date().toISOString()+")"),
  db.from("bookings").select("id",{head:true,count:"exact"}).eq("booking_status","confirmed"),
  db.from("payments").select("id",{head:true,count:"exact"}).eq("status","paid").neq("provider","mock")
 ]);
 const summaries=["إجمالي الحجوزات","الحجوزات المعلقة","الحجوزات المؤكدة","عمليات الدفع الموثقة"];
 const configuration=await db.from("settings").select(settingColumns+",hold_minutes,online_payment_enabled").eq("id",1).single();
 const settings=configuration.data as unknown as (Hotel&{hold_minutes:number;online_payment_enabled:boolean})|null;
 if(settings?.hotel_name==="فندق رؤية") settings.hotel_name=hotel.hotel_name;
 const cfg=paymentConfig(settings?.online_payment_enabled);
 return <main className="admin-wrap"><div className="shell">
  <div className="admin-head"><Brand name={settings?.hotel_name}/><h1>إدارة الفندق</h1>
   <form action={logout}><button className="button button-quiet">تسجيل الخروج</button></form></div>
  <div className="admin-metrics">{summaries.map((label,index)=><div key={label}><span>{label}</span><strong>{counts[index].error?"—":countFormat(counts[index].count)}</strong></div>)}</div>
  <nav className="admin-tabs" aria-label="أقسام لوحة الإدارة">
    {([["bookings","الحجوزات"],["rooms","الغرف والأسعار"],["settings","الإعدادات"]] as const).map(([key,label])=>
      <a className="button button-quiet" href={tabLink(key)} key={key} aria-current={tab===key?"page":undefined}>{label}</a>)}
  </nav>
  {query.saved&&<p className="notice" role="status">تم حفظ التغييرات.</p>}
  {typeof query.error==="string"&&<p className="error" role="alert">{labels[query.error]||labels.invalid}</p>}
  {tab==="bookings"&&await bookings()}
  {tab==="rooms"&&await rooms()}
  {tab==="settings"&&(settings ? <form className="admin-form" action={editSettings}>
    <h2>إعدادات الفندق</h2>
    <p>بوابة الدفع: {cfg.test?"وضع الاختبار":cfg.provider?"متصل":"غير متصل"}</p>
    <label className="checkbox"><input type="checkbox" name="online" defaultChecked={settings.online_payment_enabled&&!!cfg.provider} disabled={!cfg.provider}/>قبول المدفوعات الإلكترونية</label>
    <label><span>اسم الفندق</span><input name="hotel_name" defaultValue={settings.hotel_name} required/></label>
    <label><span>رقم الهاتف</span><input name="phone" type="tel" dir="ltr" defaultValue={settings.phone} required/></label>
    <label><span>رقم واتساب</span><input name="whatsapp" type="tel" dir="ltr" defaultValue={"+"+settings.whatsapp} required/></label>
    <label><span>العنوان</span><input name="address" defaultValue={settings.address} required/></label>
    <label><span>رابط خرائط Google</span><input name="map_url" type="url" dir="ltr" defaultValue={settings.map_url} required/></label>
    <label><span>الضريبة المضافة إلى سعر الليلة (%)</span><input name="tax" type="number" step=".01" min="0" max="100" defaultValue={settings.tax_configuration.basis_points/100} required/></label>
    <label><span>مدة حجز المخزون خلال الدفع (بالدقائق)</span><input name="hold" type="number" min={5} max={60} defaultValue={settings.hold_minutes} required/></label>
    <label><span>سياسة الحجز</span><textarea name="booking_policy" maxLength={10000} defaultValue={settings.booking_policy}/></label>
    <label><span>سياسة الإلغاء</span><textarea name="cancellation_policy" maxLength={10000} defaultValue={settings.cancellation_policy}/></label>
    <label><span>سياسة الخصوصية</span><textarea name="privacy_policy" maxLength={10000} defaultValue={settings.privacy_policy}/></label>
    <button className="button">حفظ الإعدادات</button>
  </form>:<p className="error">تعذر تحميل إعدادات الفندق.</p>)}
 </div></main>;

 async function bookings() {
  const size=30;
  const now=new Date().toISOString();
  const activeHold="and(booking_status.eq.pending_payment,hold_expires_at.gt."+now+")";
  const expiredHold="and(booking_status.eq.pending_payment,hold_expires_at.lte."+now+")";
  let builder=db.from("bookings").select(bookingColumns,{count:"exact"}).order("created_at",{ascending:false});
  if(status==="expired")builder=builder.or("booking_status.eq.expired,"+expiredHold);
  else if(status==="pending_payment")builder=builder.or(activeHold);
  else if(status)builder=builder.eq("booking_status",status);
  if(safeSearch)builder=builder.or(["reference","guest_name","guest_email","guest_phone"].map(key=>key+".ilike.%"+safeSearch+"%").join(","));
  const {data,error,count}=await builder.range((page-1)*size,page*size-1);
  const pagination=(target:number)=>"/admin?"+new URLSearchParams({q:search,status,page:String(target)});
  return <>
   <form className="admin-filter">
    <input name="q" type="search" aria-label="بحث الحجوزات" placeholder="ابحث بالمرجع أو بيانات الضيف" defaultValue={search}/>
    <select name="status" aria-label="حالة الحجز" defaultValue={status}><option value="">جميع الحالات</option>
     {Object.entries(bookingLabels).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select>
    <button className="button">بحث</button>
   </form>
   {error?<p className="error">تعذر تحميل الحجوزات.</p>:!data?.length?<p className="notice">لا توجد حجوزات مطابقة.</p>:
    <div className="table-scroll" role="region" aria-label="جدول الحجوزات" tabIndex={0}><table><thead><tr>
     {["المرجع","الضيف","الغرفة","الوصول والمغادرة","الليالي","الإجمالي","الحجز","الدفع","أُنشئ","التفاصيل"].map(x=><th scope="col" key={x}>{x}</th>)}
    </tr></thead><tbody>
     {data.map(b=>{
      const expired=b.booking_status==="pending_payment"&&b.hold_expires_at&&Date.parse(b.hold_expires_at)<=Date.parse(now);
      const canConfirm=b.booking_status==="pending_confirmation"||(b.booking_status==="manual_review"&&b.payment_status==="paid");
      return <tr key={b.id}>
       <td><bdi>{b.reference}</bdi></td><td>{b.guest_name}<small><bdi>{b.guest_email}</bdi></small><small><bdi>{b.guest_phone}</bdi></small></td>
       <td>{one(b.rooms)?.name_ar}</td><td>{displayDate(b.check_in)}<small>{displayDate(b.check_out)}</small></td>
       <td>{b.nights}</td><td>{sar(b.total_amount)} ر.س</td><td>{bookingLabels[expired?"expired":b.booking_status]}</td>
       <td>{paymentLabels[expired?"expired":b.payment_status]}</td><td>{new Date(b.created_at).toLocaleDateString("ar-SA",{calendar:"gregory",timeZone:"Asia/Riyadh"})}</td>
       <td><details><summary>عرض التفاصيل</summary>
        <small>سعر الليلة: {sar(b.nightly_price_snapshot)} ر.س</small><small>قبل الضريبة: {sar(b.subtotal)} ر.س</small><small>الضريبة: {sar(b.tax_amount)} ر.س</small>
        {b.payment_status==="paid"&&<small>إلغاء الحجز لا يرد المبلغ تلقائيًا.</small>}
        <form className="admin-table-actions" action={changeBooking}>
         <input type="hidden" name="id" value={b.id}/>
         {canConfirm&&<button className="button" name="action" value="confirm">تأكيد الحجز</button>}
         {b.booking_status!=="cancelled"&&<button className="button button-quiet" name="action" value="cancel">إلغاء الحجز</button>}
         <a className="button button-quiet" target="_blank" rel="noopener noreferrer" href={whatsappLink(b.guest_phone)}>واتساب</a>
        </form>
       </details></td>
      </tr>;
     })}
    </tbody></table></div>}
   <div className="admin-tabs">{page>1&&<a className="button button-quiet" href={pagination(page-1)}>السابق</a>}
    {Number(count)>page*size&&<a className="button button-quiet" href={pagination(page+1)}>التالي</a>}</div>
  </>;
 }

 async function rooms() {
   const {data,error}=await db.from("rooms").select("id,name_ar,price_per_night,inventory_count,is_active").order("price_per_night");
   if(error)return <p className="error">تعذر تحميل قائمة الغرف.</p>;
   return <><p className="notice">اضبط عدد الوحدات لكل نوع غرفة لتفعيل التأكيد حسب التوفر.</p>
    <div className="admin-rooms">{data.map(room=><form className="admin-form" key={room.id} action={editRoom}>
     <h3>{room.name_ar}</h3><input type="hidden" name="id" value={room.id}/>
     <label><span>السعر الليلي (ر.س)</span><input name="price" type="number" min=".01" max="100000" step=".01" defaultValue={room.price_per_night/100} required/></label>
     <label><span>عدد الوحدات المتاحة</span><input name="inventory" type="number" min={0} max={10000} defaultValue={room.inventory_count??""} placeholder="غير مهيأ"/></label>
     <label className="checkbox"><input type="checkbox" name="active" defaultChecked={room.is_active}/>النوع نشط</label>
     <button className="button">حفظ التغييرات</button>
    </form>)}</div></>;
 }
}
