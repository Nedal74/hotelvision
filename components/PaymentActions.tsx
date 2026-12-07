"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
export function PaymentActions({reference,token,amount,pending,verified,eventId,test}:{reference:string;token:string;amount:number;pending:boolean;verified:boolean;eventId?:string;test:boolean}) {
 const router=useRouter();
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 useEffect(()=>{
  if(verified && eventId && !test) {
   track("payment_success",{currency:"SAR",value:amount/100,event_id:eventId});
   track("purchase",{currency:"SAR",value:amount/100,event_id:eventId});
  }
 },[verified,eventId,amount,test]);
 useEffect(()=>{
  if (!pending) return;
  let polls=0;
  let checking=false;
  const timer=window.setInterval(async ()=>{
   if(checking || document.visibilityState!=="visible") return;
   if(++polls>8){window.clearInterval(timer);return;}
   checking=true;
   try {
    const query=new URLSearchParams({token});
    const response=await fetch("/api/payments/status/"+encodeURIComponent(reference)+"?"+query,{cache:"no-store"});
    if(response.ok && (await response.json()).paymentStatus!=="pending") {
     window.clearInterval(timer);
     router.refresh();
    }
   } catch { /* The manual refresh remains available. */ }
   finally {checking=false;}
  },6500);
  return ()=>window.clearInterval(timer);
 },[pending,reference,token,router]);
 async function action(checkout:boolean) {
  setBusy(true);setMessage("");
  try {
   const response=checkout ? await fetch("/api/payments/create",{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reference,token})
   }) : await fetch("/api/payments/status/"+encodeURIComponent(reference)+"?"+new URLSearchParams({token}),{cache:"no-store"});
   const data=await response.json();
   if(!response.ok) throw new Error(data.error);
   if(checkout) {
    track("begin_checkout",{value:amount/100,currency:"SAR"});
    window.location.assign(data.url);
   } else {
    router.refresh();
    if(data.paymentStatus==="pending")setMessage("ما زلنا بانتظار التحقق من الدفع.");
   }
  } catch(error) {setMessage((error as Error).message || "تعذر إكمال العملية.");}
  finally {setBusy(false);}
 }
 return <>
   {pending&&<><button className="button" disabled={busy} type="button" onClick={()=>void action(true)}>المتابعة إلى الدفع</button>
    <button className="button button-quiet" disabled={busy} type="button" onClick={()=>void action(false)}>تحديث حالة الدفع</button></>}
   <p className="notice" role="status">{message}</p>
 </>;
}
