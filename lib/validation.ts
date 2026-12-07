import { z } from "zod";
import { nightsBetween, todayRiyadh, validDate } from "./dates";
export function normalizeDigits(value:string) {
  return value.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16));
}
export const phoneSchema = z.string().max(32).transform(v=>normalizeDigits(v).replace(/[\s().-]/g,""))
  .transform(v=>v.replace(/^00/,"+").replace(/^0(5\d{8})$/,"+966$1").replace(/^966(5\d{8})$/,"+966$1"))
  .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/));
const date = z.string().refine(validDate);
const trip = {
 roomId:z.uuid(), checkIn:date, checkOut:date
};
function validTrip(v:{checkIn:string;checkOut:string}) {
 const nights=nightsBetween(v.checkIn,v.checkOut);
 return v.checkIn>=todayRiyadh() && nights>=1 && nights<=90;
}
export const quoteSchema=z.object(trip).refine(validTrip);
export const reserveSchema=z.object({
  ...trip,
  name:z.string().trim().min(2).max(100).regex(/^[\p{L}\p{M} .’'\-]+$/u).refine(v=>/\p{L}.*\p{L}/u.test(v)),
  email:z.string().trim().toLowerCase().max(254).pipe(z.email()),
  phone:phoneSchema, requestId:z.uuid(),
  expectedTotal:z.number().int().positive().max(1800000000)
}).refine(validTrip);
export const resultSchema=z.object({reference:z.string().regex(/^RY-\d{4}-\d{6,18}$/),token:z.uuid()});
export const verifiedSchema=z.object({
  paymentId:z.uuid(), reference:resultSchema.shape.reference, transactionId:z.string().min(1).max(200),
  eventId:z.string().min(1).max(200), amount:z.number().int().positive().max(1800000000),currency:z.literal("SAR"),
  status:z.enum(["pending","paid","failed","cancelled","expired"])
});
