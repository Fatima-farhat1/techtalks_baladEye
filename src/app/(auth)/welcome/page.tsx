import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WelcomeForm } from "@/components/auth/WelcomeForm";
import { safeNextPath } from "@/lib/navigation";
import { getSignInState } from "@/server/auth/session";

export const metadata: Metadata = { title: "Choose your username" };
export const dynamic = "force-dynamic";

/** A suggestion from the email address: "rana.haddad@gmail.com" -> "rana_haddad". */
function suggest(email: string) {
  const base = email.split("@")[0].toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 20);
  return base.length >= 3 ? base : "";
}

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNextPath((await searchParams).next);
  const state = await getSignInState();
  if (state.kind === "none") redirect("/login");
  if (state.kind === "user") redirect(next ? `/continue?next=${encodeURIComponent(next)}` : "/continue");

  const person = state.kind === "new"
    ? { name: state.google.name, email: state.google.email, resident: true, askTerms: true }
    : {
        name: state.user.fullName,
        email: state.user.email,
        resident: state.user.role === "resident",
        askTerms: state.user.role === "resident" && !state.user.acceptedTermsAt,
      };
  return <WelcomeForm {...person} suggestion={suggest(person.email)} next={next} />;
}
