export const description = "شقق مخدومة في حي النهضة بالرياض، توفر إقامة مريحة بتصاميم عصرية وأثاث حديث، وخدمات الاستقبال والضيافة والإنترنت والتنظيف الدوري، مع سهولة الوصول إلى مختلف الخدمات.";
export const seoTitle = "أجنحة الرؤية للوحدات السكنية | شقق مخدومة في حي النهضة بالرياض";
export const seoDescription = "احجز إقامتك في أجنحة الرؤية للوحدات السكنية بحي النهضة بالرياض، واستمتع بإقامة مريحة وخدمات متكاملة وأسعار واضحة وحجز مباشر.";
export const hotel = {
  hotel_name: "أجنحة الرؤية للوحدات السكنية",
  phone: "+966537956838",
  whatsapp: "966537956838",
  address: "شارع الخبر، حي النهضة، الرياض 13222، المملكة العربية السعودية",
  map_url: "https://maps.app.goo.gl/nQ28WkHCSf928DBH7",
  tax_configuration: { basis_points: 0 },
  booking_policy: "", cancellation_policy: "", privacy_policy: ""
};
export type Hotel = typeof hotel;
export type Room = { id: string; slug: string; name_ar: string; description_ar: string; price_per_night: number; image_url: string | null; availability: string };
export const navigation = [
  ["الرئيسية", "home"], ["الغرف", "rooms"], ["خدماتنا", "services"], ["معرض الصور", "gallery"], ["الموقع", "location"]
];
export const photos = {
  lobby: { src: "/images/hotel/lobby.webp", alt: "ردهة أجنحة الرؤية للوحدات السكنية ومنطقة الجلوس", label: "ردهة الفندق", position: "center 66%", height: 960 },
  living: { src: "/images/hotel/living.webp", alt: "صالة جلوس بأثاث عصري في أجنحة الرؤية للوحدات السكنية", label: "صالة الجلوس", position: "center 66%", height: 988 },
  reception: { src: "/images/hotel/reception.webp", alt: "مدخل أجنحة الرؤية للوحدات السكنية ومنطقة الاستقبال", label: "منطقة الاستقبال", position: "center 64%", height: 960 },
  bedroom: { src: "/images/hotel/bedroom.webp", alt: "سرير مزدوج في إحدى غرف أجنحة الرؤية للوحدات السكنية", label: "غرفة نوم", position: "center 70%", height: 1104 },
  bathroom: { src: "/images/hotel/bathroom.webp", alt: "حمام في أجنحة الرؤية للوحدات السكنية", label: "الحمام", position: "center 71%", height: 960 },
};
export const gallery = Object.values(photos);
export const heroPhotos = [photos.lobby, photos.living, photos.reception];
export const neutralRoomPhotos = [photos.bedroom, photos.living, photos.lobby];
export const whatsappLink = (number: string) => "https://wa.me/" + number.replace(/\D/g, "");
export const bookingLabels: Record<string,string> = {
  pending_confirmation: "بانتظار التأكيد", pending_payment: "بانتظار الدفع", confirmed: "مؤكد",
  cancelled: "ملغى", expired: "منتهي", manual_review: "قيد المراجعة"
};
export const paymentLabels: Record<string,string> = {
  unpaid: "غير مدفوع", pending: "قيد الدفع", paid: "مدفوع", failed: "فشل الدفع",
  cancelled: "ألغي الدفع", expired: "انتهت مهلة الدفع", refunded: "مسترد"
};
