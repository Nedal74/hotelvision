create type booking_state as enum ('pending_confirmation','pending_payment','confirmed','cancelled','expired','manual_review');
create type payment_state as enum ('unpaid','pending','paid','failed','cancelled','expired','refunded');

create table rooms (
 id uuid primary key default gen_random_uuid(),
 slug text not null unique,
 name_ar text not null,
 description_ar text not null,
 price_per_night integer not null check (price_per_night between 1 and 10000000),
 image_url text,
 inventory_count integer check (inventory_count between 0 and 10000),
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create sequence booking_number;
create table bookings (
 id uuid primary key default gen_random_uuid(),
 reference text not null unique,
 request_id uuid not null unique,
 access_token uuid not null unique default gen_random_uuid(),
 guest_name text not null,
 guest_email text not null,
 guest_phone text not null,
 room_id uuid not null references rooms(id),
 check_in date not null,
 check_out date not null,
 nights integer generated always as (check_out - check_in) stored,
 nightly_price_snapshot integer not null check (nightly_price_snapshot > 0),
 subtotal integer not null,
 tax_amount integer not null check (tax_amount >= 0),
 total_amount integer not null,
 currency text not null default 'SAR' check (currency='SAR'),
 booking_status booking_state not null,
 payment_status payment_state not null,
 hold_expires_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (check_out - check_in between 1 and 90),
 check (subtotal=nightly_price_snapshot*(check_out-check_in) and total_amount=subtotal+tax_amount)
);
create index bookings_inventory on bookings(room_id, check_in, check_out)
 where booking_status in ('pending_payment','confirmed');
create index bookings_recent on bookings(created_at desc);
create table payments (
 id uuid primary key default gen_random_uuid(),
 booking_id uuid not null unique references bookings(id),
 provider text not null,
 provider_payment_id text,
 amount integer not null check (amount > 0),
 currency text not null default 'SAR' check (currency='SAR'),
 status payment_state not null default 'pending',
 checkout_url text,
 paid_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (provider, provider_payment_id)
);
create table payment_events (
 id uuid primary key default gen_random_uuid(),
 provider text not null,
 provider_event_id text not null,
 payment_id uuid not null references payments(id),
 processed_at timestamptz not null default now(),
 processing_status text not null check (processing_status in ('processed','ignored','mismatch')),
 unique (provider, provider_event_id)
);
create table settings (
 id integer primary key check (id=1),
 hotel_name text not null,
 phone text not null,
 whatsapp text not null,
 address text not null,
 map_url text not null,
 online_payment_enabled boolean not null default false,
 tax_configuration jsonb not null default '{"basis_points":0}',
 booking_policy text not null default '',
 cancellation_policy text not null default '',
 privacy_policy text not null default '',
 hold_minutes integer not null default 15 check (hold_minutes between 5 and 60),
 updated_at timestamptz not null default now(),
 check (jsonb_typeof(tax_configuration->'basis_points')='number'
  and (tax_configuration->>'basis_points')::integer between 0 and 10000)
);
create table admin_users (user_id uuid primary key references auth.users(id) on delete cascade);
create table rate_limits (key text primary key, hits integer not null, expires_at timestamptz not null);
create index rate_limits_expiry on rate_limits(expires_at);

alter table rooms enable row level security;
alter table bookings enable row level security;
alter table payments enable row level security;
alter table payment_events enable row level security;
alter table settings enable row level security;
alter table admin_users enable row level security;
alter table rate_limits enable row level security;

revoke all on rooms,bookings,payments,payment_events,settings,admin_users,rate_limits from public,anon,authenticated;
grant all on rooms,bookings,payments,payment_events,settings,admin_users,rate_limits to service_role;
grant usage, select on sequence booking_number to service_role;
grant select (id,slug,name_ar,description_ar,price_per_night,image_url) on rooms to anon,authenticated;
grant select (id,hotel_name,phone,whatsapp,address,map_url,tax_configuration,booking_policy,cancellation_policy,privacy_policy) on settings to anon,authenticated;
create policy published_rooms on rooms for select to anon,authenticated using (is_active);
create policy public_settings on settings for select to anon,authenticated using (id=1);

create function touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
create trigger touch_rooms before update on rooms for each row execute function touch_updated_at();
create trigger touch_bookings before update on bookings for each row execute function touch_updated_at();
create trigger touch_payments before update on payments for each row execute function touch_updated_at();
create trigger touch_settings before update on settings for each row execute function touch_updated_at();

create function consume_limit(p_key text,p_limit integer,p_seconds integer) returns boolean
 language plpgsql set search_path = public as $$
declare hit_count integer;
begin
 if random() < .01 then delete from rate_limits where expires_at < now(); end if;
 insert into rate_limits as l values (p_key,1,now()+make_interval(secs=>p_seconds))
 on conflict (key) do update set
   hits=case when l.expires_at <= now() then 1 else least(l.hits,p_limit)+1 end,
   expires_at=case when l.expires_at <= now() then excluded.expires_at else l.expires_at end
 returning hits into hit_count;
 return hit_count <= p_limit;
end $$;

-- Inventory is measured per night. Writers lock the same room row before checking.
create function room_has_space(p_room uuid,p_in date,p_out date,p_units integer,p_exclude uuid default null)
 returns boolean language sql set search_path = public as $$
 select p_units > 0 and not exists (
  select 1
  from generate_series(0,p_out-p_in-1) as night(offset_days)
  join bookings b on b.room_id=p_room
   and b.check_in <= p_in+night.offset_days and b.check_out > p_in+night.offset_days
   and b.id is distinct from p_exclude
   and (b.booking_status='confirmed' or
      (b.booking_status='pending_payment' and b.hold_expires_at > clock_timestamp()))
  group by night.offset_days having count(*) >= p_units
 );
$$;

create function quote_booking(p_room uuid,p_in date,p_out date,p_online boolean) returns jsonb
 language plpgsql set search_path = public as $$
declare r rooms; s settings; n integer; sub integer; tax integer;
begin
 if p_in is null or p_out is null or p_in < (now() at time zone 'Asia/Riyadh')::date
  or p_out-p_in not between 1 and 90 then raise exception 'invalid_dates'; end if;
 select * into r from rooms where id=p_room and is_active;
 if not found then raise exception 'inactive_room'; end if;
 select * into strict s from settings where id=1;
 if (p_online and r.inventory_count is null) or
  (r.inventory_count is not null and not room_has_space(r.id,p_in,p_out,r.inventory_count)) then
  raise exception 'unavailable';
 end if;
 n := p_out-p_in; sub := r.price_per_night*n;
 tax := round(sub::numeric * coalesce((s.tax_configuration->>'basis_points')::integer,0)/10000)::integer;
 return jsonb_build_object('room',r.name_ar,'nightly',r.price_per_night,'nights',n,'subtotal',sub,'tax',tax,
    'total',sub+tax,'currency','SAR','checkIn',p_in,'checkOut',p_out,'online',p_online);
end $$;

create function create_booking(p_request uuid,p_room uuid,p_in date,p_out date,p_name text,p_email text,p_phone text,
 p_expected_total integer,p_provider text default null) returns bookings
 language plpgsql set search_path = public as $$
declare b bookings; q jsonb; seq text; online boolean := p_provider is not null; hold integer;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into b from bookings where request_id=p_request;
 if found then
  if (b.room_id,b.check_in,b.check_out,b.guest_name,b.guest_email,b.guest_phone,b.total_amount)
   is distinct from (p_room,p_in,p_out,p_name,p_email,p_phone,p_expected_total) then raise exception 'request_conflict'; end if;
  return b;
 end if;
 perform 1 from rooms where id=p_room for update;
 -- Recheck the checkout switch under lock for live providers.
 select hold_minutes into strict hold from settings where id=1
  and (not online or p_provider='mock' or online_payment_enabled) for share;
 q := quote_booking(p_room,p_in,p_out,online);
 if (q->>'total')::integer <> p_expected_total then raise exception 'price_changed'; end if;
 seq := nextval('booking_number')::text;
 insert into bookings (reference,request_id,room_id,check_in,check_out,guest_name,guest_email,guest_phone,
   nightly_price_snapshot,subtotal,tax_amount,total_amount,booking_status,payment_status,hold_expires_at)
 values ('RY-'||extract(year from now() at time zone 'Asia/Riyadh')::text||'-'||lpad(seq,greatest(6,length(seq)),'0'),
   p_request,p_room,p_in,p_out,p_name,p_email,p_phone,(q->>'nightly')::integer,(q->>'subtotal')::integer,
   (q->>'tax')::integer,(q->>'total')::integer,
   case when online then 'pending_payment'::booking_state else 'pending_confirmation'::booking_state end,
   case when online then 'pending'::payment_state else 'unpaid'::payment_state end,
   case when online then clock_timestamp()+make_interval(mins=>hold) end)
 returning * into b;
 if online then insert into payments(booking_id,provider,amount,currency) values (b.id,p_provider,b.total_amount,b.currency); end if;
 return b;
end $$;

create function change_booking(p_booking uuid,p_action text) returns void
 language plpgsql set search_path = public as $$
declare b bookings; r rooms;
begin
 select * into strict r from rooms where id=(select room_id from bookings where id=p_booking) for update;
 select * into strict b from bookings where id=p_booking for update;
 if p_action='cancel' then
  update bookings set booking_status='cancelled',hold_expires_at=null where id=b.id;
 elsif p_action='confirm' and b.booking_status='confirmed' then
  return;
 elsif p_action='confirm' and (b.booking_status='pending_confirmation' or
       (b.booking_status='manual_review' and b.payment_status='paid')) then
  if not r.is_active or not coalesce(room_has_space(r.id,b.check_in,b.check_out,r.inventory_count,b.id),false)
   then raise exception 'unavailable'; end if;
  update bookings set booking_status='confirmed',hold_expires_at=null where id=b.id;
 else raise exception 'invalid_action'; end if;
end $$;

create function edit_room(p_room uuid,p_price integer,p_inventory integer,p_active boolean) returns void
 language plpgsql set search_path = public as $$
declare peak bigint;
begin
 perform 1 from rooms where id=p_room for update;
 if not found then raise exception 'inactive_room'; end if;
 with ranges as (
   select greatest(check_in,(now() at time zone 'Asia/Riyadh')::date) as starts,check_out as ends
   from bookings where room_id=p_room and check_out > (now() at time zone 'Asia/Riyadh')::date and
   (booking_status='confirmed' or (booking_status='pending_payment' and hold_expires_at > clock_timestamp()))
 ), movements as (
   select starts as day,1 as delta from ranges union all select ends,-1 from ranges
 ), running as (
   select sum(sum(delta)) over (order by day) as units from movements group by day
 )
 select coalesce(max(units),0) into peak from running;
 if coalesce(p_inventory,0) < peak then raise exception 'inventory_committed'; end if;
 update rooms set price_per_night=p_price,inventory_count=p_inventory,is_active=p_active where id=p_room;
end $$;

-- A checkout session may be attached by the provider response or a verified webhook that arrives first.
create function attach_checkout(p_payment uuid,p_transaction text,p_url text) returns payments
 language plpgsql set search_path = public as $$
declare p payments;
begin
 update payments set provider_payment_id=p_transaction,checkout_url=coalesce(checkout_url,p_url)
 where id=p_payment and (provider_payment_id is null or provider_payment_id=p_transaction)
 returning * into p;
 if not found then raise exception 'payment_mismatch'; end if;
 return p;
end $$;

create function apply_payment_event(p_provider text,p_event text,p_payment uuid,p_transaction text,
 p_reference text,p_amount integer,p_currency text,p_status payment_state) returns text
 language plpgsql set search_path = public as $$
declare r rooms; b bookings; p payments; event_row uuid; outcome text; next_state booking_state;
begin
 select * into p from payments where id=p_payment and provider=p_provider;
 if not found then return 'unknown'; end if;
 select * into strict r from rooms where id=(select room_id from bookings where id=p.booking_id) for update;
 select * into strict b from bookings where id=p.booking_id for update;
 select * into strict p from payments where id=p_payment for update;
 insert into payment_events(provider,provider_event_id,payment_id,processing_status)
 values (p_provider,p_event,p.id,'ignored') on conflict (provider,provider_event_id) do nothing returning id into event_row;
 if event_row is null then return 'duplicate'; end if;
 if (p_amount,p_currency,p_reference) is distinct from (p.amount,p.currency,b.reference)
  or nullif(p_transaction,'') is null or (p.provider_payment_id is not null and p.provider_payment_id <> p_transaction)
  or p_status not in ('pending','paid','failed','cancelled','expired') then
   outcome := 'mismatch';
 elsif p.status='paid' or p_status='pending' or (p.status<>'pending' and p_status<>'paid') then
   outcome := 'ignored';
 else
   next_state := b.booking_status;
   if p_status='paid' then
    next_state := case
     when b.booking_status in ('pending_payment','expired') and r.is_active and
      b.check_in >= (now() at time zone 'Asia/Riyadh')::date and
      room_has_space(r.id,b.check_in,b.check_out,r.inventory_count,b.id) then 'confirmed'::booking_state
     else 'manual_review'::booking_state end;
   elsif b.booking_status='pending_payment' then
    next_state := case when p_status='cancelled' then 'cancelled'::booking_state else 'expired'::booking_state end;
   end if;
   begin
    update payments set provider_payment_id=p_transaction,status=p_status,
      paid_at=case when p_status='paid' then clock_timestamp() end where id=p.id;
    update bookings set booking_status=next_state,payment_status=p_status,hold_expires_at=null where id=b.id;
    outcome := 'processed';
   exception when unique_violation then
    outcome := 'mismatch';
   end;
 end if;
 update payment_events set processing_status=outcome where id=event_row;
 return outcome;
end $$;

revoke execute on function touch_updated_at(),consume_limit(text,integer,integer),room_has_space(uuid,date,date,integer,uuid),
 quote_booking(uuid,date,date,boolean),create_booking(uuid,uuid,date,date,text,text,text,integer,text),
 change_booking(uuid,text),edit_room(uuid,integer,integer,boolean),attach_checkout(uuid,text,text),
 apply_payment_event(text,text,uuid,text,text,integer,text,payment_state) from public,anon,authenticated;
grant execute on function consume_limit(text,integer,integer),room_has_space(uuid,date,date,integer,uuid),
 quote_booking(uuid,date,date,boolean),create_booking(uuid,uuid,date,date,text,text,text,integer,text),
 change_booking(uuid,text),edit_room(uuid,integer,integer,boolean),attach_checkout(uuid,text,text),
 apply_payment_event(text,text,uuid,text,text,integer,text,payment_state) to service_role;
