import { notFound } from "next/navigation";
import { publicData } from "@/lib/data";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
export const dynamic="force-dynamic";
export async function generateMetadata({params}:{params:Promise<{kind:string}>}) {
 const {kind}=await params;
 if(!["privacy","booking"].includes(kind))notFound();
 return {title:kind==="privacy"?"سياسة الخصوصية | فندق رؤية":"سياسة الحجز والإلغاء | فندق رؤية",alternates:{canonical:"/policy/"+kind}};
}
export default async function PolicyPage({params}:{params:Promise<{kind:string}>}) {
 const {kind}=await params;
 if(!["privacy","booking"].includes(kind))notFound();
 const {settings}=await publicData();
 const privacy=kind==="privacy";
 return <><Header name={settings.hotel_name} phone={settings.phone}/>
  <main className="shell section policy">
   <h1>{privacy?"سياسة الخصوصية":"سياسة الحجز والإلغاء"}</h1>
   {privacy ? <p>{settings.privacy_policy || "نستخدم الاسم والبريد الإلكتروني ورقم الجوال لمعالجة طلب الحجز والتواصل معك بشأن الإقامة. للاستفسار بشأن البيانات، تواصل مع الفندق."}</p> : <>
     <h2>الحجز</h2><p>{settings.booking_policy || "تخضع طلبات الحجز لمراجعة التوفر وتأكيد الفندق."}</p>
     <h2>الإلغاء</h2><p>{settings.cancellation_policy || "للاستفسار عن شروط إلغاء حجزك، يرجى التواصل مع الفندق."}</p>
   </>}
  </main><Footer settings={settings}/></>;
}
