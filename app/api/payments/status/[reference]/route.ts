import { resultSchema } from "@/lib/validation";
import { bookingByToken, bookingStatus } from "@/lib/data";
import { failure, HttpError, json, rateLimit } from "@/lib/http";
import { reconcilePayment } from "@/lib/payments";
export async function GET(request:Request,{params}:{params:Promise<{reference:string}>}) {
  try {
    await rateLimit(request.headers,"payment-status",90,600);
    const parsed=resultSchema.safeParse({...await params,token:new URL(request.url).searchParams.get("token")});
    if (!parsed.success) throw new HttpError(400,"بيانات الحجز غير صالحة.");
    const {reference,token}=parsed.data;
    await rateLimit(request.headers,"status-booking",15,60,token);
    const booking=await bookingByToken(reference,token);
    if (!booking) throw new HttpError(404,"لم يتم العثور على الحجز.");
    await reconcilePayment(booking);
    const latest=await bookingByToken(reference,token);
    return json({reference,...bookingStatus(latest ?? booking)});
  } catch(error) { return failure(error); }
}
