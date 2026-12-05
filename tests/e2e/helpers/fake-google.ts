/**
 * A stand-in for Google sign-in, started by start-server.ts, so tests never call Google. It is a
 * small OpenID Connect provider: the app's Google provider (GOOGLE_ISSUER) discovers it and
 * verifies its signed ID tokens exactly as it would Google's.
 *
 *   GET  /.well-known/openid-configuration, /jwks
 *   GET  /authorize   with ?login_hint=<email>: signs that person in at once. Without it: a small
 *                     "choose an account" form (Email, Name, "Email not verified").
 *   POST /token       the ID token for a code
 *   GET  /userinfo    the same claims, for the access token
 *
 * Extra authorize parameters (passed through by Auth.js from the sign-in request):
 *   name=<display name>, unverified=1 (email_verified false), sub=<Google account id>
 * The account id is otherwise derived from the email, so the same email is the same account.
 */
import { createHash, createSign, generateKeyPairSync, randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";

interface Grant {
  email: string;
  name: string;
  verified: boolean;
  sub: string;
  nonce?: string;
  clientId: string;
}

const b64 = (value: string | Buffer) => Buffer.from(value).toString("base64url");
export const fakeGoogleSub = (email: string) => `g-${createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 20)}`;

export function startFakeGoogle(port: number): Promise<Server> {
  const base = `http://127.0.0.1:${port}`;
  const issuer = `${base}/`;
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "fake-google", alg: "RS256", use: "sig" };
  const grants = new Map<string, Grant>();
  const accessTokens = new Map<string, Grant>();

  const claims = (grant: Grant) => ({ sub: grant.sub, email: grant.email, email_verified: grant.verified, name: grant.name });

  function idToken(grant: Grant) {
    const now = Math.floor(Date.now() / 1000);
    const header = b64(JSON.stringify({ alg: "RS256", kid: "fake-google", typ: "JWT" }));
    const payload = b64(
      JSON.stringify({
        iss: issuer,
        aud: grant.clientId,
        ...claims(grant),
        iat: now,
        exp: now + 3600,
        ...(grant.nonce && { nonce: grant.nonce }),
      }),
    );
    const signature = createSign("RSA-SHA256").update(`${header}.${payload}`).sign(privateKey);
    return `${header}.${payload}.${b64(signature)}`;
  }

  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", base);
    const json = (status: number, body: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      if (url.pathname === "/.well-known/openid-configuration") {
        return json(200, {
          issuer,
          authorization_endpoint: `${base}/authorize`,
          token_endpoint: `${base}/token`,
          jwks_uri: `${base}/jwks`,
          userinfo_endpoint: `${base}/userinfo`,
          response_types_supported: ["code"],
          subject_types_supported: ["public"],
          id_token_signing_alg_values_supported: ["RS256"],
          code_challenge_methods_supported: ["S256"],
        });
      }
      if (url.pathname === "/jwks") return json(200, { keys: [jwk] });

      if (url.pathname === "/authorize") {
        const q = url.searchParams;
        const email = q.get("login_hint")?.trim().toLowerCase();
        if (!email) {
          // Google's account chooser, reduced to a form that comes back here with login_hint.
          const hidden = [...q].map(([k, v]) => `<input type="hidden" name="${k}" value="${v.replace(/"/g, "&quot;")}">`).join("");
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          return res.end(`<!doctype html><title>Fake Google</title><h1>Choose an account</h1>
<form method="get" action="/authorize">${hidden}
<label>Email <input name="login_hint" type="email"></label>
<label>Name <input name="name"></label>
<label><input type="checkbox" name="unverified" value="1"> Email not verified</label>
<button type="submit">Sign in</button></form>`);
        }
        const code = randomBytes(16).toString("hex");
        grants.set(code, {
          email,
          name: q.get("name") || email.split("@")[0],
          verified: q.get("unverified") !== "1",
          sub: q.get("sub") || fakeGoogleSub(email),
          nonce: q.get("nonce") ?? undefined,
          clientId: q.get("client_id") ?? "",
        });
        const back = new URL(q.get("redirect_uri")!);
        back.searchParams.set("code", code);
        if (q.get("state")) back.searchParams.set("state", q.get("state")!);
        res.writeHead(302, { Location: back.toString() });
        return res.end();
      }

      if (url.pathname === "/token" && req.method === "POST") {
        const body = new URLSearchParams(raw);
        const grant = grants.get(body.get("code") ?? "");
        if (!grant) return json(400, { error: "invalid_grant" });
        grants.delete(body.get("code")!);
        const accessToken = randomBytes(12).toString("hex");
        accessTokens.set(accessToken, grant);
        return json(200, { access_token: accessToken, token_type: "Bearer", expires_in: 3600, scope: "openid email profile", id_token: idToken(grant) });
      }
      if (url.pathname === "/userinfo") {
        const grant = accessTokens.get(req.headers.authorization?.replace(/^Bearer /, "") ?? "");
        return grant ? json(200, claims(grant)) : json(401, { error: "invalid_token" });
      }
      json(404, {});
    });
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}
