import { redirect } from "next/navigation";

/** Accounts are created by signing in with Google (/login, then /welcome). */
export default function SignupPage() {
  redirect("/login");
}
