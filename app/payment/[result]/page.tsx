import { notFound } from "next/navigation";
import { BookingResult, type Search } from "@/components/BookingResult";
export const dynamic="force-dynamic";
export const metadata={robots:{index:false,follow:false}};
export default async function PaymentResult({params,searchParams}:{params:Promise<{result:string}>;searchParams:Search}) {
 const {result}=await params;
 if(!["success","failed","cancelled"].includes(result))notFound();
 return <BookingResult searchParams={searchParams}/>;
}
