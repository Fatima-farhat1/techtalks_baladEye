/**
 * Sign-in (Auth.js) with Google, or with a username (or email) and password. Newcomers sign up
 * with Google only, then choose a username and password on /welcome; so does every account made
 * before passwords existed, once.
 *
 * The session is an encrypted JWT cookie holding only who signed in: `uid` (our user id) or,
 * for someone new, `pending` (their Google identity until they pick a username on /welcome).
 * Role and everything else are read from MongoDB on every request (server/auth/session.ts),
 * so a role change or removal takes effect at once.
 */
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { demoAuthorize, demoLoginEnabled } from "@/server/auth/demo-login";
import { authorizePassword, findUserIdByGoogleId, linkGoogleAccount, TooManyAttempts, type GoogleIdentity } from "@/server/services/accounts";

/** Too many password attempts: the login form says so instead of "wrong password". */
class RateLimited extends CredentialsSignin {
  code = "rate_limited";
}

/** The caller's network, for the attempt limit (Vercel sets x-forwarded-for). */
function network(request: Request | undefined) {
  return request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request?.headers.get("x-real-ip") || "local";
}

declare module "next-auth" {
  interface Session {
    uid?: string;
    pending?: GoogleIdentity;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    uid?: string;
    pending?: GoogleIdentity;
  }
}

const DAY = 24 * 60 * 60;

function secret() {
  const value = process.env.AUTH_SECRET || process.env.SESSION_SECRET;
  if (value || process.env.NODE_ENV === "production") return value; // Auth.js refuses to start without one
  return "dev-only-auth-secret-not-for-production";
}

/** The verified Google identity from the ID token, or null. */
type GoogleProfile = { sub?: string | null; email?: string | null; email_verified?: unknown; name?: string | null };

function identity(profile: GoogleProfile | undefined) {
  if (!profile?.sub || !profile.email || profile.email_verified !== true) return null;
  return { sub: profile.sub, email: profile.email.toLowerCase(), name: profile.name?.trim() ?? "" } satisfies GoogleIdentity;
}

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  trustHost: true,
  secret: secret(),
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      // Tests only: a fake Google (tests/e2e/helpers/fake-google.ts). Production uses Google's own.
      ...(process.env.GOOGLE_ISSUER && { issuer: process.env.GOOGLE_ISSUER }),
      authorization: { params: { prompt: "select_account" } },
    }),
    // Username (or email) + password, for accounts that have set one (server/services/accounts.ts).
    Credentials({
      id: "password",
      name: "Password",
      credentials: { identifier: {}, password: {} },
      async authorize(c, request) {
        try {
          const id = await authorizePassword({ identifier: c?.identifier, password: c?.password }, network(request));
          return id ? { id } : null;
        } catch (error) {
          if (error instanceof TooManyAttempts) throw new RateLimited();
          throw error;
        }
      },
    }),
    // DEMO ONLY (DEMO_LOGIN=1): username + password, for forwarded ports where Google cannot call back.
    ...(demoLoginEnabled()
      ? [Credentials({
          credentials: { username: {}, password: {} },
          async authorize(c) {
            const id = await demoAuthorize(c?.username, c?.password);
            return id ? { id } : null;
          },
        })]
      : []),
  ],
  session: { strategy: "jwt", maxAge: 30 * DAY },
  pages: { signIn: "/login", error: "/login" },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "password") return true;
      if (account?.provider === "credentials") return demoLoginEnabled();
      if (account?.provider !== "google") return false;
      const google = identity(profile as GoogleProfile);
      // Only emails Google has verified: they are what links an account or a staff invite.
      if (!google) return "/login?error=EmailNotVerified";
      const result = await linkGoogleAccount(google);
      return result.kind === "conflict" ? "/login?error=AccountConflict" : true;
    },
    async jwt({ token, account, profile, user }) {
      if (account?.provider === "credentials" || account?.provider === "password") return user?.id ? { uid: user.id } : token;
      if (account) {
        // A fresh sign-in: keep only who it is (no name, email or picture in the cookie).
        const google = identity(profile as GoogleProfile)!;
        const uid = await findUserIdByGoogleId(google.sub);
        return uid ? { uid } : { pending: google };
      }
      // A newcomer who has since picked a username now has an account.
      if (!token.uid && token.pending) {
        const uid = await findUserIdByGoogleId(token.pending.sub);
        if (uid) return { uid };
      }
      return token;
    },
    session({ session, token }) {
      return { expires: session.expires, uid: token.uid, pending: token.pending };
    },
  },
});
