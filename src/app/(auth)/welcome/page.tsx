import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WelcomeForm } from "@/components/auth/WelcomeForm";
import { safeNextPath } from "@/lib/navigation";
import { getSignInState } from "@/server/auth/session";

export const metadata: Metadata = { title: "Choose your username and password" };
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
    ? { name: state.google.name, email: state.google.email, resident: true, askTerms: true, returning: false }
    : {
        name: state.user.fullName,
        email: state.user.email,
        resident: state.user.role === "resident",
        askTerms: state.user.role === "resident" && !state.user.acceptedTermsAt,
        // An account from before passwords: its username is filled in, and may be kept or changed.
        returning: Boolean(state.user.username),
      };
  // Fill in what an older account already has: its English and/or Arabic username.
  const current = state.kind === "welcome" ? state.user : undefined;
  const english = current?.username && /^[a-z0-9_]+$/.test(current.username) ? current.username : "";
  const arabic = current?.usernameAr || (current?.username && !english ? current.username : "");
  return (
    <WelcomeForm
      {...person}
      suggestion={current?.username ? english : suggest(person.email)}
      suggestionAr={arabic ?? ""}
      next={next}
    />
  );
}
