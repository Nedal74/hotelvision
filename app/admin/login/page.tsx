import { Brand } from "@/components/Brand";
import { login } from "../actions";
import type { Search } from "@/components/BookingResult";
export const metadata={title:"دخول الإدارة | أجنحة الرؤية للوحدات السكنية",robots:{index:false,follow:false}};
export default async function AdminLogin({searchParams}:{searchParams:Search}) {
 const {error}=await searchParams;
 return <main className="admin-wrap"><div className="shell admin-login">
   <div className="admin-head"><Brand/></div>
   <form action={login} className="admin-form"><h1>دخول الإدارة</h1>
    {error&&<p className="error" role="alert">{error==="rate"?"يرجى المحاولة بعد قليل.":error==="setup"?"اتصال قاعدة البيانات غير متاح.":"تعذر تسجيل الدخول بهذه البيانات."}</p>}
    <label><span>البريد الإلكتروني</span><input type="email" name="email" dir="ltr" required autoComplete="username"/></label>
    <label><span>كلمة المرور</span><input type="password" name="password" dir="ltr" required autoComplete="current-password"/></label>
    <button className="button">تسجيل الدخول</button>
   </form>
 </div></main>;
}
