insert into rooms (slug,name_ar,description_ar,price_per_night) values
 ('studio','ستوديو','غرفة نوم مع حمام خاص',40000),
 ('one-bedroom','غرفة وصالة','غرفة نوم وصالة وحمام خاص',45000),
 ('two-bedroom','غرفتان وصالة','غرفتا نوم وصالة وحمام خاص',50000)
on conflict (slug) do nothing;

insert into settings (id,hotel_name,phone,whatsapp,address,map_url) values
 (1,'أجنحة الرؤية للوحدات السكنية','+966537956838','966537956838','شارع الخبر، حي النهضة، الرياض 13222، المملكة العربية السعودية','https://maps.app.goo.gl/nQ28WkHCSf928DBH7')
on conflict (id) do nothing;
