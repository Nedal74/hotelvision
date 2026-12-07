import "server-only";
import { createHash } from "node:crypto";
import { database } from "./supabase";
export class HttpError extends Error {
  constructor(public status:number,message:string) { super(message); }
}
export function failure(error:unknown) {
  if (error instanceof HttpError) return json({error:error.message},error.status);
  const code = typeof error==="object" && error!==null && "message" in error ? error.message : "";
  const messages: Record<string,string> = {
    invalid_dates:"يرجى اختيار تواريخ إقامة صالحة.", inactive_room:"نوع الغرفة غير متاح.",
    unavailable:"الإقامة غير متاحة في التواريخ المحددة.", price_changed:"تغير السعر. تحقق من التوفر والسعر مجددًا.",
    request_conflict:"تغيّرت بيانات الطلب. أعد التحقق من السعر.",
    payment_mismatch:"تعذر مطابقة بيانات الدفع."
  };
  if (typeof code==="string" && messages[code]) return json({error:messages[code]},409);
  console.error("Roya request failed",typeof error==="object" && error && "code" in error ? error.code : "unexpected");
  return json({error:"تعذر إكمال العملية الآن. يرجى المحاولة لاحقًا."},503);
}
export function json(data:unknown,status=200) {
  return Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
}
export async function readBody(request:Request,max=8192) {
  if (Number(request.headers.get("content-length")) > max) throw new HttpError(413,"الطلب أكبر من الحد المسموح.");
  const reader=request.body?.getReader();
  if (!reader) return "";
  const decoder=new TextDecoder();
  let size=0, result="";
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if (done) return result+decoder.decode();
      size+=value.byteLength;
      if (size>max) { await reader.cancel(); throw new HttpError(413,"الطلب أكبر من الحد المسموح."); }
      result+=decoder.decode(value,{stream:true});
    }
  } finally { reader.releaseLock(); }
}
export async function bodyJson(request:Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new HttpError(415,"نوع الطلب غير مدعوم.");
  const body=await readBody(request);
  try { return JSON.parse(body) as unknown; } catch { throw new HttpError(400,"بيانات الطلب غير صالحة."); }
}
export async function rateLimit(headers:Headers,scope:string,limit:number,seconds:number,identity?:string) {
  const header=process.env.TRUSTED_CLIENT_IP_HEADER || (process.env.VERCEL ? "x-vercel-forwarded-for" : "");
  const ip=(header && headers.get(header)?.split(",")[0]?.trim()) || "shared";
  const key=createHash("sha256").update(scope+"|"+(identity ?? ip)).digest("hex");
  const {data,error}=await database().rpc("consume_limit",{p_key:key,p_limit:limit,p_seconds:seconds});
  if (error) throw error;
  if (!data) throw new HttpError(429,"محاولات كثيرة. يرجى المحاولة بعد قليل.");
}
