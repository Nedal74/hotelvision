type EventName = "view_room"|"select_room"|"begin_booking"|"submit_booking"|"begin_checkout"|"payment_success"|"purchase"|"whatsapp_click"|"phone_click";
type EventFields = { room?:string; value?:number; currency?:"SAR"; event_id?:string };
type TrackingWindow = Window & { royaMarketingConsent?:boolean };
export function track(event:EventName,fields:EventFields={}) {
  if (typeof window==="undefined" || !(window as TrackingWindow).royaMarketingConsent) return;
  if (event==="purchase" && fields.event_id) {
    const key="roya-purchase-"+fields.event_id;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key,"1");
    } catch { /* Vendor-level deduplication uses the stable event ID. */ }
  }
  window.dispatchEvent(new CustomEvent("roya:analytics",{detail:{event,...fields}}));
}
