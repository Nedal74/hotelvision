import "server-only";
import { liveProviders } from "./provider";
export function paymentConfig(enabled=false) {
  const requested = process.env.PAYMENT_MODE || "disabled";
  const sar = (process.env.PAYMENT_CURRENCY || "SAR")==="SAR";
  const test = sar && requested==="test" && process.env.NODE_ENV==="development" && !!process.env.PAYMENT_WEBHOOK_SECRET;
  const id = process.env.PAYMENT_PROVIDER;
  const live = sar && requested==="live" && id && Object.hasOwn(liveProviders,id) ? liveProviders[id] : undefined;
  const provider = live?.isConfigured() ? live : undefined;
  return { mode: test ? "test" as const : provider && enabled ? "live" as const : "disabled" as const, provider, test };
}
