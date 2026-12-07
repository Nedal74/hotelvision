import "server-only";
import { redirect } from "next/navigation";
import { database,databaseReady,userAuth } from "./supabase";
export async function isAllowedAdmin(userId:string) {
 const {data,error}=await database().from("admin_users").select("user_id").eq("user_id",userId).maybeSingle();
 return !error && !!data;
}
export async function requireAdmin() {
 if(!databaseReady())redirect("/admin/login");
 const auth=await userAuth();
 const {data:{user},error}=await auth.auth.getUser();
 if(error || !user || !await isAllowedAdmin(user.id))redirect("/admin/login");
 return {auth,db:database()};
}
