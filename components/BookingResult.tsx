import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { notFound } from "next/navigation";
import { bookingByToken, bookingStatus, one, publicData } from "@/lib/data";
import { bookingLabels, paymentLabels, whatsappLink } from "@/lib/brand";
import { resultSchema } from "@/lib/validation";
import { databaseReady } from "@/lib/supabase";
import { displayDate, sar } from "@/lib/dates";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { ContactLink } from "./ContactLink";
import { PaymentActions } from "./PaymentActions";

export type Search=Promise<Record<string,string|string[]|undefined>>;
export async function BookingResult({searchParams}:{searchParams:Search}) {
 const raw=await searchParams;
 const parsed=resultSchema.safeParse(raw);
 if(!parsed.success || !databaseReady()) notFound();
 const {reference,token}=parsed.data;
 const [booking,catalog]=await Promise.all([bookingByToken(reference,token),publicData()]);
 if(!booking) notFound();
 const {settings}=catalog;
 const status=bookingStatus(booking);
 const payment=one(booking.payments);
 const message=status.bookingStatus==="pending_confirmation" ? "تم استلام طلب حجزك، وسيتم التواصل معك لتأكيد الإقامة." :
  status.bookingStatus==="confirmed" ? "تم تأكيد إقامتك في فندق رؤية." :
  status.bookingStatus==="manual_review" ? "حجزك قيد المراجعة. يرجى التواصل مع الفندق." :
  status.paymentStatus==="pending" ? "سنحدّث حالة الحجز بعد التحقق من الدفع." : bookingLabels[status.bookingStatus];
 return <><Header name={settings.hotel_name} phone={settings.phone}/><main className="shell section result-main">
   <div className="result-card">
    <p className="eyebrow"><span/>{payment?.provider==="mock"?"دفع تجريبي":"الحجز"}</p>
    <h1>{status.bookingStatus==="confirmed"?"تأكيد الحجز":"حالة حجزك"}</h1><p>{message}</p>
    <dl>
      <div><dt>مرجع الحجز</dt><dd><bdi>{reference}</bdi></dd></div>
      <div><dt>نوع الغرفة</dt><dd>{one(booking.rooms)?.name_ar}</dd></div>
      <div><dt>الوصول</dt><dd>{displayDate(booking.check_in)}</dd></div>
      <div><dt>المغادرة</dt><dd>{displayDate(booking.check_out)}</dd></div>
      <div><dt>الإجمالي</dt><dd>{sar(booking.total_amount)} ر.س</dd></div>
      <div><dt>حالة الدفع</dt><dd>{paymentLabels[status.paymentStatus]}</dd></div>
      <div><dt>حالة الحجز</dt><dd>{bookingLabels[status.bookingStatus]}</dd></div>
    </dl>
    <PaymentActions reference={reference} token={token} amount={booking.total_amount}
      pending={status.bookingStatus==="pending_payment" && status.paymentStatus==="pending"}
      verified={status.paymentStatus==="paid"} eventId={payment?.id} test={payment?.provider==="mock"}/>
    {status.paymentStatus!=="paid" && ["cancelled","expired"].includes(status.bookingStatus) && <Link href="/#booking" className="button">ابدأ طلب حجز جديد</Link>}
    <ContactLink className="button button-quiet" href={whatsappLink(settings.whatsapp)}><MessageCircle size={19}/>الدعم عبر واتساب</ContactLink>
   </div>
 </main><Footer settings={settings}/></>;
}
