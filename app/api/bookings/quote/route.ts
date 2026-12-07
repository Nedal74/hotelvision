import { quoteSchema } from "@/lib/validation";
import { database, databaseReady } from "@/lib/supabase";
import { settingsForPayments } from "@/lib/data";
import { bodyJson, failure, HttpError, json, rateLimit } from "@/lib/http";
export async function POST(request:Request) {
  try {
    if (!databaseReady()) throw new HttpError(503,"الحجز الإلكتروني غير متاح حاليًا. تواصل مع الفندق.");
    await rateLimit(request.headers,"quote",80,600);
    const parsed=quoteSchema.safeParse(await bodyJson(request));
    if (!parsed.success) throw new HttpError(400,"يرجى اختيار الغرفة وتواريخ إقامة صالحة.");
    const {roomId,checkIn,checkOut}=parsed.data;
    const config=await settingsForPayments();
    const {data,error}=await database().rpc("quote_booking",{
      p_room:roomId,p_in:checkIn,p_out:checkOut,p_online:config.mode!=="disabled"
    });
    if (error) throw error;
    return json({...data,test:config.test});
  } catch(error) { return failure(error); }
}
