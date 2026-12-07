"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { databaseReady,userAuth } from "@/lib/supabase";
import { isAllowedAdmin,requireAdmin } from "@/lib/admin";
import { HttpError,rateLimit } from "@/lib/http";
import { phoneSchema,normalizeDigits } from "@/lib/validation";
import { paymentConfig } from "@/lib/payments/config";

export async function login(form:FormData) {
 const invalid="/admin/login?error=credentials";
 if(!databaseReady())redirect("/admin/login?error=setup");
 const parsed=z.object({email:z.email().max(254),password:z.string().min(1).max(256)}).safeParse({
  email:String(form.get("email")??"").trim().toLowerCase(),password:form.get("password")
 });
 if(!parsed.success)redirect(invalid);
 const requestHeaders=await headers();
 try {
  await rateLimit(requestHeaders,"admin-login",25,600);
  await rateLimit(requestHeaders,"admin-account",10,600,parsed.data.email);
 } catch(e) {redirect("/admin/login?error="+(e instanceof HttpError && e.status===429?"rate":"setup"));}
 const auth=await userAuth();
 const {data,error}=await auth.auth.signInWithPassword(parsed.data);
 if(error || !data.user)redirect(invalid);
 if(!await isAllowedAdmin(data.user.id)) {
  await auth.auth.signOut({scope:"local"});
  redirect(invalid);
 }
 redirect("/admin");
}
export async function logout() {
 const auth=await userAuth();
 await auth.auth.signOut({scope:"local"});
 redirect("/admin/login");
}

export async function changeBooking(form:FormData) {
 const {db}=await requireAdmin();
 const value=z.object({id:z.uuid(),action:z.enum(["confirm","cancel"])}).safeParse(Object.fromEntries(form));
 if(!value.success)redirect("/admin?error=invalid");
 const {error}=await db.rpc("change_booking",{p_booking:value.data.id,p_action:value.data.action});
 redirect(error?"/admin?error="+(error.message==="unavailable"?"unavailable":"invalid"):"/admin?saved=1");
}
const priceSchema=z.string().transform(v=>normalizeDigits(v).trim().replace("٫","."))
 .pipe(z.string().regex(/^\d{1,6}(?:\.\d{1,2})?$/)).transform(v=>Math.round(Number(v)*100))
 .pipe(z.number().int().min(1).max(10000000));
const inventorySchema=z.string().transform(v=>normalizeDigits(v).trim())
 .pipe(z.string().regex(/^\d{0,5}$/)).transform(v=>v===""?null:Number(v))
 .pipe(z.number().int().min(0).max(10000).nullable());
export async function editRoom(form:FormData) {
 const {db}=await requireAdmin();
 const parsed=z.object({id:z.uuid(),price:priceSchema,inventory:inventorySchema,active:z.literal("on").optional()}).safeParse(Object.fromEntries(form));
 if(!parsed.success)redirect("/admin?tab=rooms&error=invalid");
 const r=parsed.data;
 const {error}=await db.rpc("edit_room",{p_room:r.id,p_price:r.price,p_inventory:r.inventory,p_active:r.active==="on"});
 redirect(error?"/admin?tab=rooms&error="+(error.message==="inventory_committed"?"committed":"invalid"):"/admin?tab=rooms&saved=1");
}
const mapUrl=z.url({protocol:/^https$/}).refine(v=>{
 const u=new URL(v);
 return !u.username&&!u.password&&!u.port&&["maps.app.goo.gl","maps.google.com","www.google.com","google.com"].includes(u.hostname)
   && (u.hostname==="maps.app.goo.gl" || u.hostname==="maps.google.com" || /^\/maps(?:\/|$)/.test(u.pathname));
});
export async function editSettings(form:FormData) {
 const {db}=await requireAdmin();
 const parsed=z.object({
   hotel_name:z.string().trim().min(2).max(100),phone:phoneSchema,whatsapp:phoneSchema,
   address:z.string().trim().min(5).max(300),map_url:mapUrl,
   booking_policy:z.string().trim().max(10000),cancellation_policy:z.string().trim().max(10000),privacy_policy:z.string().trim().max(10000),
   tax:priceSchema.or(z.literal("0").transform(()=>0)).pipe(z.number().max(10000)),
   hold:z.coerce.number().int().min(5).max(60),online:z.literal("on").optional()
 }).safeParse(Object.fromEntries(form));
 if(!parsed.success)redirect("/admin?tab=settings&error=invalid");
 const {tax,hold,online,...fields}=parsed.data;
 if(online&&!paymentConfig().provider)redirect("/admin?tab=settings&error=payment");
 if(online) {
  const {data,error}=await db.from("rooms").select("id").eq("is_active",true).gt("inventory_count",0).limit(1);
  if(error||!data.length)redirect("/admin?tab=settings&error=inventory");
 }
 const {error}=await db.from("settings").update({...fields,whatsapp:fields.whatsapp.slice(1),
   tax_configuration:{basis_points:tax},hold_minutes:hold,online_payment_enabled:online==="on"}).eq("id",1);
 redirect(error?"/admin?tab=settings&error=invalid":"/admin?tab=settings&saved=1");
}
