import type { PaymentProvider } from "./types";
// Register the provider here after implementing its officially documented adapter.
export const liveProviders: Readonly<Record<string,PaymentProvider>> = Object.freeze({});
