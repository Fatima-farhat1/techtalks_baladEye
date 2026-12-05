import path from 'node:path';

/**
 * Sign-in is Google via Auth.js (src/auth.ts), whose encrypted cookie can't be made outside
 * Next. These checks replace it with a stand-in session: `createToken(uid, expiresAt)` gives a
 * test token, and `auth()` accepts it only if unchanged and unexpired, so forged and expired
 * sessions are still refused. The real cookie is covered by the browser specs (auth.spec.ts).
 * Accounts are treated as complete (username chosen).
 */
export function sessionStubs(root, getCookie) {
  const createToken = (uid, expiresAt) => `test|${uid}|${expiresAt}|ok`;
  const read = token => {
    const [kind, uid, expiresAt, ok, extra] = String(token ?? '').split('|');
    return kind === 'test' && ok === 'ok' && extra === undefined && Number(expiresAt) > Date.now() ? uid : null;
  };
  return [
    [path.resolve(root, 'src/server/auth/token.ts'), { createToken }],
    [path.resolve(root, 'src/auth.ts'), {
      auth: async () => { const uid = read(getCookie()); return uid ? { uid, expires: '' } : null; },
      signOut: async () => {},
    }],
    [path.resolve(root, 'src/server/services/accounts.ts'), { needsWelcome: () => false }],
  ];
}
