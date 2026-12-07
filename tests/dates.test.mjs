import test from "node:test";
import assert from "node:assert/strict";
import { calculate, nextDate, nightsBetween, todayRiyadh, validDate } from "../lib/dates.ts";
test("Riyadh calendar rolls over at 21:00 UTC",()=>{
 assert.equal(todayRiyadh(new Date("2026-12-07T20:59:59Z")),"2026-12-07");
 assert.equal(todayRiyadh(new Date("2026-12-07T21:00:00Z")),"2026-12-08");
});
test("hotel nights and halala rounding",()=>{
 assert.equal(nightsBetween("2026-12-07","2026-12-09"),2);
 assert.deepEqual(calculate(40000,2,0),{subtotal:80000,tax:0,total:80000});
 assert.deepEqual(calculate(45000,3,1500),{subtotal:135000,tax:20250,total:155250});
 assert.deepEqual(calculate(10003,1,1500),{subtotal:10003,tax:1500,total:11503});
 assert.equal(nextDate("2028-02-28"),"2028-02-29");
 assert.equal(validDate("2026-02-29"),false);
 assert.equal(validDate("2026-13-01"),false);
});
