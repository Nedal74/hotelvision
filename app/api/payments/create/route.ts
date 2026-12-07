import { resultSchema } from "@/lib/validation";
import { bookingByToken } from "@/lib/data";
import { openCheckout } from "@/lib/payments";
import { bodyJson, failure, HttpError, json, rateLimit } from "@/lib/http";
export async function POST(request:Request) {
  try {
    await rateLimit(request.headers,"checkout",30,600);
    const parsed=resultSchema.safeParse(await bodyJson(request));
    if (!parsed.success) throw new HttpError(400,"بيانات الحجز غير صالحة.");
    const {reference,token}=parsed.data;
    await rateLimit(request.headers,"checkout-booking",8,120,token);
    const booking=await bookingByToken(reference,token);
    if (!booking) throw new HttpError(404,"لم يتم العثور على الحجز.");
    return json({url:await openCheckout(booking,token)});
  } catch(error) { return failure(error); }
}
