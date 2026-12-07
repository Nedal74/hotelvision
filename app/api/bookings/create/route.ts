import { reserveSchema } from "@/lib/validation";
import { database, databaseReady } from "@/lib/supabase";
import { one, settingsForPayments } from "@/lib/data";
import { bodyJson, failure, HttpError, json, rateLimit } from "@/lib/http";
export async function POST(request:Request) {
  try {
    if (!databaseReady()) throw new HttpError(503,"الحجز الإلكتروني غير متاح حاليًا. تواصل مع الفندق.");
    await rateLimit(request.headers,"booking",20,600);
    const parsed=reserveSchema.safeParse(await bodyJson(request));
    if (!parsed.success) throw new HttpError(400,"راجع الاسم والبريد الإلكتروني ورقم الجوال وتواريخ الإقامة.");
    const b=parsed.data;
    const config=await settingsForPayments();
    const provider=config.mode==="test"?"mock":config.mode==="live"?config.provider?.id:null;
    const {data,error}=await database().rpc("create_booking",{
      p_request:b.requestId,p_room:b.roomId,p_in:b.checkIn,p_out:b.checkOut,p_name:b.name,p_email:b.email,
      p_phone:b.phone,p_expected_total:b.expectedTotal,p_provider:provider ?? null
    });
    if (error) throw error;
    const booking=one<{reference:string;access_token:string;booking_status:string}>(data);
    if(!booking)throw new Error("Booking RPC returned no record");
    return json({reference:booking.reference, token:booking.access_token,online:booking.booking_status==="pending_payment"},201);
  } catch(error) { return failure(error); }
}
