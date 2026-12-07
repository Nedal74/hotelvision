export type PaymentStatus = "pending" | "paid" | "failed" | "cancelled" | "expired";
export type CheckoutInput = {
  paymentId: string; reference: string; amount: number; currency: "SAR"; holdExpiresAt: string;
  successUrl: string; failedUrl: string; cancelledUrl: string;
};
export type VerifiedPayment = {
  paymentId:string; reference:string; transactionId:string; eventId:string;
  amount:number; currency:"SAR"; status:PaymentStatus;
};
export interface PaymentProvider {
  readonly id: string;
  isConfigured(): boolean;
  createCheckoutSession(input:CheckoutInput):Promise<{transactionId:string;url:string}>;
  verifyPayment(transactionId:string):Promise<VerifiedPayment|null>;
  getPaymentStatus(transactionId:string):Promise<PaymentStatus|null>;
  verifyWebhook(payload:string,headers:Headers):Promise<boolean>;
  parseWebhookEvent(payload:string):VerifiedPayment|null|Promise<VerifiedPayment|null>;
}
