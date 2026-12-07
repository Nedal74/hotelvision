"use server";
import { notFound,redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { bookingByToken, one } from "@/lib/data";
import { paymentConfig } from "@/lib/payments/config";
import { mockSignature } from "@/lib/payments/mock-provider";
import { appUrl } from "@/lib/supabase";
import { resultSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/http";

export async function simulatePayment(form:FormData) {
 if(!paymentConfig().test) notFound();
 const parsed=resultSchema.extend({scenario:z.enum(["paid","failed","cancelled","expired","duplicate","mismatch"])}).safeParse(Object.fromEntries(form));
 if(!parsed.success) notFound();
 const {reference,token,scenario}=parsed.data;
 const booking=await bookingByToken(reference,token);
 const payment=booking&&one(booking.payments);
 if(!payment || payment.provider!=="mock" || !payment.provider_payment_id) notFound();
 await rateLimit(await headers(),"mock-checkout",25,60,payment.id);
 const status=scenario==="duplicate"||scenario==="mismatch"?"paid":scenario;
 const raw=JSON.stringify({
  paymentId:payment.id,transactionId:payment.provider_payment_id,reference,amount:payment.amount+(scenario==="mismatch"?1:0),
  currency:payment.currency,eventId:"mock_"+payment.id+"_"+scenario,status
 });
 const send=()=>fetch(appUrl()+"/api/payments/webhook",{method:"POST",headers:{"content-type":"application/json","x-roya-mock-signature":mockSignature(raw)},body:raw,cache:"no-store"});
 const webhook=await send();
 if(!webhook.ok) throw new Error("Mock webhook failed");
 if(scenario==="duplicate") {
  const second=await send();
  if(!second.ok || (await second.json()).processing!=="duplicate")throw new Error("Mock deduplication failed");
 }
 const result=status==="cancelled"?"cancelled":status==="paid"?"success":"failed";
 redirect("/payment/"+result+"?"+new URLSearchParams({reference,token}));
}
