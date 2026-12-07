import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { hotel } from "@/lib/brand";
export default function NotFound() {
 return <><Header name={hotel.hotel_name} phone={hotel.phone}/>
  <main className="shell section result-main"><div className="result-card">
   <h1>الصفحة غير متاحة</h1><p>تحقق من الرابط أو عد إلى موقع الفندق.</p>
   <Link className="button" href="/">العودة إلى الرئيسية</Link>
  </div></main>
  <Footer settings={hotel}/>
 </>;
}
