import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";

test("booking, inventory, RLS and payment invariants", async(t)=>{
 const db=new PGlite();
 t.after(()=>db.close());
 await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key);");
 for(const file of ["migrations/20261207000100_roya.sql","seed.sql"]) {
  await db.exec(await readFile(new URL("../supabase/"+file,import.meta.url),"utf8"));
 }
 const sql=(statement,params=[])=>db.query(statement,params);
 const row=async(statement,params)=>(await sql(statement,params)).rows[0];
 const value=async(statement,params)=>Object.values(await row(statement,params))[0];
 const room=async(slug)=>await value("select id from rooms where slug=$1",[slug]);
 const quote=(id,start,end,online=false)=>value("select quote_booking($1,current_date+$2::int,current_date+$3::int,$4)",[id,start,end,online]);
 const reserve=(id,start,end,total,provider=null,request=randomUUID())=>row(
  "select * from create_booking($1,$2,current_date+$3::int,current_date+$4::int,$5,$6,$7,$8,$9)",
  [request,id,start,end,"اسم الضيف","guest@example.test","+966500000000",total,provider]
 );
 const edit=(id,price,inventory,active=true)=>sql("select edit_room($1,$2,$3,$4)",[id,price,inventory,active]);
 const admin=(b,action)=>sql("select change_booking($1,$2)",[b.id,action]);
 const booking=(id)=>row("select * from bookings where id=$1",[id]);
 const payment=(id)=>row("select * from payments where booking_id=$1",[id]);
 const mark=(b,p,event,status,override={})=>value("select apply_payment_event($1,$2,$3,$4,$5,$6,$7,$8)",[
  "mock",event,p.id,override.transaction??"txn_"+p.id,b.reference,override.amount??p.amount,override.currency??"SAR",status
 ]);
 const studio=await room("studio"), one=await room("one-bedroom"), two=await room("two-bedroom");

 assert.deepEqual((await sql("select price_per_night from rooms order by price_per_night")).rows.map(r=>r.price_per_night),[40000,45000,50000]);
 await assert.rejects(quote(studio,4,6,true),/unavailable/);
 await assert.rejects(quote(studio,-2,1),/invalid_dates/);
 await assert.rejects(quote(studio,4,4),/invalid_dates/);
 await assert.rejects(quote(studio,4,95),/invalid_dates/);
 const initial=await quote(studio,4,6);
 assert.equal(initial.total,80000);
 const request=randomUUID();
 const pending=await reserve(studio,4,6,80000,null,request);
 assert.match(pending.reference,/^RY-\d{4}-\d{6}$/);
 assert.equal(pending.booking_status,"pending_confirmation");
 assert.equal(pending.payment_status,"unpaid");
 assert.equal((await reserve(studio,4,6,80000,null,request)).id,pending.id);
 await assert.rejects(reserve(studio,4,7,80000,null,request),/request_conflict/);
 await assert.rejects(admin(pending,"confirm"),/unavailable/);
 await edit(studio,41000,1);
 await assert.rejects(reserve(studio,4,6,80000),/price_changed/);
 assert.equal((await quote(studio,4,6)).total,82000);
 assert.equal((await booking(pending.id)).nightly_price_snapshot,40000);
 await admin(pending,"confirm");
 await assert.rejects(edit(studio,41000,0),/inventory_committed/);
 assert.equal((await quote(studio,6,7)).total,41000);
 await assert.rejects(quote(studio,5,7),/unavailable/);
 await admin(pending,"cancel");
 assert.equal((await quote(studio,4,6)).total,82000);
 await sql("update settings set tax_configuration='{\"basis_points\":1500}'");
 assert.equal((await quote(one,4,6)).total,103500);
 assert.equal((await quote(two,4,6)).total,115000);
 await sql("update settings set tax_configuration='{\"basis_points\":0}'");
 await edit(two,50000,1,false);
 await assert.rejects(quote(two,4,6),/inactive_room/);

 await sql("set role anon");
 assert.equal(await value("select count(id) from rooms"),2);
 await assert.rejects(sql("select count(*) from bookings"),/permission denied/);
 await assert.rejects(sql("select consume_limit('abc',1,5)"),/permission denied/);
 await assert.rejects(sql("select online_payment_enabled from settings"),/permission denied/);
 await sql("reset role");
 assert.equal(await value("select consume_limit('test',1,5)"),true);
 assert.equal(await value("select consume_limit('test',1,5)"),false);

 await edit(one,45000,1);
 const contenders=await Promise.allSettled([
  reserve(one,8,10,90000,"mock"),
  reserve(one,8,10,90000,"mock")
 ]);
 assert.equal(contenders.filter(x=>x.status==="fulfilled").length,1);
 const winner=contenders.find(x=>x.status==="fulfilled").value;
 const attempt=await payment(winner.id);
 await sql("select attach_checkout($1,$2,$3)",[attempt.id,"txn_"+attempt.id,"https://example.test"]);
 await assert.rejects(sql("select attach_checkout($1,$2,$3)",[attempt.id,"wrong","https://example.test"]),/payment_mismatch/);
 await assert.rejects(admin(winner,"confirm"),/invalid_action/);
 assert.equal(await mark(winner,attempt,"mismatch-amount","paid",{amount:1}),"mismatch");
 assert.equal(await mark(winner,attempt,"mismatch-currency","paid",{currency:"USD"}),"mismatch");
 assert.equal(await mark(winner,attempt,"mismatch-transaction","paid",{transaction:"wrong"}),"mismatch");
 assert.equal((await booking(winner.id)).payment_status,"pending");
 assert.equal(await mark(winner,attempt,"successful","paid"),"processed");
 assert.equal(await mark(winner,attempt,"successful","paid"),"duplicate");
 assert.equal(await mark(winner,attempt,"later-failure","failed"),"ignored");
 assert.equal((await booking(winner.id)).booking_status,"confirmed");
 await admin(winner,"cancel");
 assert.equal((await booking(winner.id)).payment_status,"paid");
 assert.equal((await quote(one,8,10,true)).total,90000);
 for(const [i,status] of ["failed","cancelled","expired"].entries()) {
  const b=await reserve(one,11,12,45000,"mock");
  assert.equal(await mark(b,await payment(b.id),"terminal-"+i,status),"processed");
  assert.equal((await booking(b.id)).payment_status,status);
 }
 const late=await reserve(one,11,12,45000,"mock");
 await sql("update bookings set hold_expires_at=now()-interval '1 min' where id=$1",[late.id]);
 const replacement=await reserve(one,11,12,45000,"mock");
 assert.equal(await mark(late,await payment(late.id),"late-no-space","paid"),"processed");
 assert.equal((await booking(late.id)).booking_status,"manual_review");
 await assert.rejects(admin(late,"confirm"),/unavailable/);
 await admin(replacement,"cancel");
 await admin(late,"confirm");
 assert.equal((await booking(late.id)).booking_status,"confirmed");
 const expired=await reserve(one,12,13,45000,"mock");
 await sql("update bookings set hold_expires_at=now()-interval '1 min' where id=$1",[expired.id]);
 assert.equal(await mark(expired,await payment(expired.id),"late-with-space","paid"),"processed");
 assert.equal((await booking(expired.id)).booking_status,"confirmed");

 // Adjacent bookings consume one unit on each night, even when two reservations intersect the requested range.
 await edit(two,50000,2,true);
 const a=await reserve(two,20,21,50000),b=await reserve(two,21,22,50000);
 await admin(a,"confirm");await admin(b,"confirm");
 assert.equal((await quote(two,20,22,true)).total,100000);
});
