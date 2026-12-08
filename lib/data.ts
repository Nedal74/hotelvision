import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { hotel, type Hotel, type Room } from "./brand";
import { database, databaseReady } from "./supabase";
import { paymentConfig } from "./payments/config";
export const settingColumns = "hotel_name,phone,whatsapp,address,map_url,tax_configuration,booking_policy,cancellation_policy,privacy_policy";
export async function publicData(): Promise<{settings:Hotel;rooms:Room[];ready:boolean}> {
  if (!databaseReady()) {
    const rooms = process.env.NODE_ENV !== "production" && process.env.LOCAL_DESIGN_PREVIEW === "1" ? await previewRooms() : [];
    return { settings:hotel, rooms, ready:false };
  }
  const db = database();
  const [roomResult, settingsResult] = await Promise.all([
    db.from("rooms").select("id,slug,name_ar,description_ar,price_per_night,image_url,inventory_count").eq("is_active",true).order("price_per_night"),
    db.from("settings").select(settingColumns + ",online_payment_enabled").eq("id",1).single()
  ]);
  if (roomResult.error || settingsResult.error) {
    console.error("Public catalog unavailable",roomResult.error?.code,settingsResult.error?.code);
    return {settings:hotel,rooms:[],ready:false};
  }
  const {online_payment_enabled,...settings} = settingsResult.data as unknown as Hotel & {online_payment_enabled:boolean};
  const online = paymentConfig(online_payment_enabled).mode !== "disabled";
  const rooms = roomResult.data.map(({inventory_count,...room})=>({
    ...room, availability: inventory_count === 0 ? "غير متاح حاليًا" :
      online ? inventory_count===null ? "التوفر قيد الإعداد" : "تحقق من التوفر" : "متاح لطلب الحجز"
  }));
  return {settings:{...settings,hotel_name:settings.hotel_name === "فندق رؤية" ? hotel.hotel_name : settings.hotel_name},rooms,ready:true};
}
async function previewRooms(): Promise<Room[]> {
  const seed = await readFile(join(process.cwd(),"supabase","seed.sql"),"utf8");
  return Array.from(seed.matchAll(/\('([a-z-]+)','([^']+)','([^']+)',(\d+)\)/g), ([,slug,name_ar,description_ar,price],i)=>({
    id:"00000000-0000-4000-8000-00000000000"+(i+1),slug,name_ar,description_ar,
    price_per_night:Number(price),image_url:null,availability:"عرض تجريبي"
  }));
}
export async function settingsForPayments() {
  const {data,error} = await database().from("settings").select("online_payment_enabled").eq("id",1).single();
  if (error) throw error;
  return paymentConfig(data.online_payment_enabled);
}
export async function bookingByToken(reference:string, token:string) {
  const {data,error} = await database().from("bookings")
    .select("id,reference,check_in,check_out,nights,total_amount,currency,booking_status,payment_status,hold_expires_at,rooms(name_ar),payments(id,provider,provider_payment_id,amount,currency,status,checkout_url)")
    .eq("reference",reference).eq("access_token",token).maybeSingle();
  if (error) throw error;
  return data;
}
export type PrivateBooking = NonNullable<Awaited<ReturnType<typeof bookingByToken>>>;
export function bookingStatus(b:PrivateBooking) {
  const expired = b.booking_status==="pending_payment" && !!b.hold_expires_at && new Date(b.hold_expires_at).getTime() <= Date.now();
  return {bookingStatus:expired?"expired":b.booking_status,paymentStatus:expired?"expired":b.payment_status};
}
export const one = <T,>(value:T|T[]|null):T|null => Array.isArray(value) ? value[0] ?? null : value;
