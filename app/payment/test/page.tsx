import { notFound } from "next/navigation";
import { paymentConfig } from "@/lib/payments/config";
import { bookingByToken, one, publicData } from "@/lib/data";
import { resultSchema } from "@/lib/validation";
import { sar } from "@/lib/dates";
import { simulatePayment } from "./actions";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import type { Search } from "@/components/BookingResult";
export const metadata={robots:{index:false}};
export default async function TestCheckout({searchParams}:{searchParams:Search}) {
 if(!paymentConfig().test)notFound();
 const parsed=resultSchema.safeParse(await searchParams);
 if(!parsed.success)notFound();
 const {reference,token}=parsed.data;
 const booking=await bookingByToken(reference,token);
 if(!booking || one(booking.payments)?.provider!=="mock")notFound();
 const {settings}=await publicData();
 const scenarios=[
   ["paid","نجاح الدفع"],["failed","فشل الدفع"],["cancelled","إلغاء الدفع"],
   ["expired","انتهاء المهلة"],["duplicate","إرسال إشعار مكرر"],["mismatch","اختبار مبلغ غير مطابق"]
 ];
 return <><Header name={settings.hotel_name} phone={settings.phone}/><main className="shell section result-main">
  <div className="result-card"><h1>صفحة الدفع التجريبي</h1><p>بيئة تطوير. لن يتم خصم أي مبلغ حقيقي.</p>
   <p><bdi>{reference}</bdi> · {sar(booking.total_amount)} ر.س</p>
   <form action={simulatePayment}>
    <input type="hidden" name="reference" value={reference}/><input type="hidden" name="token" value={token}/>
    {scenarios.map(([key,label])=><button className="button button-quiet" key={key} name="scenario" value={key}>{label}</button>)}
   </form>
  </div>
 </main><Footer settings={settings}/></>;
}
