import "server-only";
import { appUrl, database } from "../supabase";
import { one, type PrivateBooking } from "../data";
import { HttpError } from "../http";
import { verifiedSchema } from "../validation";
import { paymentConfig } from "./config";
import { mockProvider } from "./mock-provider";

export function paymentAdapter(id:string) {
  const cfg=paymentConfig();
  if (id==="mock" && cfg.test) return mockProvider();
  if (cfg.provider?.id===id) return cfg.provider;
  return undefined;
}
export async function openCheckout(booking:PrivateBooking,token:string) {
  const payment=one(booking.payments);
  if (!payment || booking.booking_status!=="pending_payment" || booking.payment_status!=="pending" ||
      !booking.hold_expires_at || new Date(booking.hold_expires_at).getTime()<=Date.now()) {
    throw new HttpError(409,"انتهت جلسة الدفع أو لم تعد متاحة.");
  }
  const provider=paymentAdapter(payment.provider);
  if (!provider) throw new HttpError(409,"الدفع الإلكتروني غير متاح.");
  if (payment.checkout_url) return payment.checkout_url;
  const destination=(status:string)=>{
    const url=new URL("/payment/"+status,appUrl());
    url.search=new URLSearchParams({reference:booking.reference,token}).toString();
    return url.href;
  };
  // The adapter must pass the payment UUID as the gateway's idempotency key.
  const session=await provider.createCheckoutSession({
    paymentId:payment.id,reference:booking.reference,amount:payment.amount,currency:"SAR",holdExpiresAt:booking.hold_expires_at,
    successUrl:destination("success"),failedUrl:destination("failed"),cancelledUrl:destination("cancelled")
  });
  const checkoutUrl=new URL(session.url);
  if ((provider.id==="mock" ? checkoutUrl.origin!==appUrl() : checkoutUrl.protocol!=="https:") ||
      checkoutUrl.username || checkoutUrl.password || !session.transactionId || session.transactionId.length>200) {
    throw new HttpError(502,"تعذر فتح صفحة الدفع.");
  }
  const {data,error}=await database().rpc("attach_checkout",{
    p_payment:payment.id,p_transaction:session.transactionId,p_url:checkoutUrl.href
  });
  if (error) throw error;
  const attached=one<{checkout_url:string}>(data);
  if(!attached?.checkout_url)throw new Error("Checkout RPC returned no URL");
  return attached.checkout_url;
}
export async function applyVerified(provider:string,input:unknown) {
  const result=verifiedSchema.safeParse(input);
  if (!result.success) throw new HttpError(400,"بيانات الدفع غير صالحة.");
  const event=result.data;
  const {data,error}=await database().rpc("apply_payment_event",{
    p_provider:provider,p_event:event.eventId,p_payment:event.paymentId,p_transaction:event.transactionId,
    p_reference:event.reference,p_amount:event.amount,p_currency:event.currency,p_status:event.status
  });
  if (error) throw error;
  return data as string;
}
export async function reconcilePayment(booking:PrivateBooking) {
  const payment=one(booking.payments);
  if (payment?.provider_payment_id && payment.status==="pending") {
    const provider=paymentAdapter(payment.provider);
    if (!provider) return;
    const verified=await provider.verifyPayment(payment.provider_payment_id);
    if (verified && verified.status!=="pending" && verified.paymentId===payment.id &&
        verified.transactionId===payment.provider_payment_id) await applyVerified(provider.id,verified);
  }
}
