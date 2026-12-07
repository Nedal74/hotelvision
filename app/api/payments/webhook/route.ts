import { failure, HttpError, json, rateLimit, readBody } from "@/lib/http";
import { applyVerified, paymentAdapter } from "@/lib/payments";
import { paymentConfig } from "@/lib/payments/config";
export async function POST(request:Request) {
  try {
    const config=paymentConfig();
    const provider=paymentAdapter(config.test?"mock":config.provider?.id ?? "");
    if (!provider) throw new HttpError(404,"غير متاح.");
    const raw=await readBody(request,65536);
    if (!await provider.verifyWebhook(raw,request.headers)) throw new HttpError(401,"توقيع غير صالح.");
    await rateLimit(request.headers,"verified-webhook",1000,60,provider.id);
    const event=await provider.parseWebhookEvent(raw);
    if (!event) return json({received:true,processing:"ignored"});
    const outcome=await applyVerified(provider.id,event);
    return json({received:true,processing:outcome});
  } catch(error) { return failure(error); }
}
