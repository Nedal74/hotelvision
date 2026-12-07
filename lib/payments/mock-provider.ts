import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { verifiedSchema } from "../validation";
import { appUrl, database } from "../supabase";
import type { CheckoutInput, PaymentProvider, VerifiedPayment } from "./types";

export function mockSignature(payload:string) {
  return createHmac("sha256",process.env.PAYMENT_WEBHOOK_SECRET!).update(payload).digest("hex");
}
export function mockProvider():PaymentProvider {
  return {
    id:"mock",
    isConfigured:()=>process.env.NODE_ENV==="development" && !!process.env.PAYMENT_WEBHOOK_SECRET,
    async createCheckoutSession(input:CheckoutInput) {
      const token=new URL(input.successUrl).searchParams.get("token")!;
      const url=new URL("/payment/test",appUrl());
      url.search=new URLSearchParams({reference:input.reference,token}).toString();
      return {transactionId:"mock_"+input.paymentId,url:url.href};
    },
    async verifyPayment(transactionId:string) {
      if (!transactionId.startsWith("mock_") || !z.uuid().safeParse(transactionId.slice(5)).success) return null;
      const {data,error}=await database().from("payments").select("id,amount,currency,status,bookings(reference)")
        .eq("provider","mock").eq("provider_payment_id",transactionId).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const record=Array.isArray(data.bookings)? data.bookings[0]:data.bookings;
      const parsed=verifiedSchema.safeParse({paymentId:data.id,reference:record?.reference,transactionId,
        eventId:"mock_status_"+data.id+"_"+data.status,amount:data.amount,currency:data.currency,status:data.status});
      return parsed.success ? parsed.data : null;
    },
    async getPaymentStatus(transactionId:string) { return (await this.verifyPayment(transactionId))?.status ?? null; },
    async verifyWebhook(payload:string,headers:Headers) {
      const sig=headers.get("x-roya-mock-signature");
      return !!sig && /^[a-f\d]{64}$/.test(sig) && timingSafeEqual(Buffer.from(sig,"hex"),Buffer.from(mockSignature(payload),"hex"));
    },
    parseWebhookEvent(payload:string):VerifiedPayment|null {
      try {
        const parsed=verifiedSchema.safeParse(JSON.parse(payload));
        return parsed.success ? parsed.data : null;
      } catch { return null; }
    }
  };
}
