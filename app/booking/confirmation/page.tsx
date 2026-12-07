import { BookingResult, type Search } from "@/components/BookingResult";
export const dynamic="force-dynamic";
export const metadata={robots:{index:false,follow:false}};
export default function Confirmation({searchParams}:{searchParams:Search}) {
 return <BookingResult searchParams={searchParams}/>;
}
