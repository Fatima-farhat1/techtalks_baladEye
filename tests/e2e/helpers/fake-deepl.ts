/**
 * A stand-in for the DeepL API, started by start-server.ts, so tests never call the real
 * service. "Translates" by prefixing "عربي: ". Text with Arabic letters is reported as
 * already Arabic; text containing FAIL_DEEPL makes it answer 500.
 *   POST /v2/translate  (DeepL's request and response shape)
 *   GET  /calls         -> { calls: string[][] }   every batch received
 *   POST /reset         clears the log
 */
import { createServer, type Server } from "node:http";

export const FAKE_PREFIX = "عربي: ";
const ARABIC = /[؀-ۿ]/;

export function startFakeDeepl(port: number): Promise<Server> {
  const calls: string[][] = [];
  const server = createServer((req, res) => {
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(body));
    };
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      if (req.method === "GET" && req.url === "/calls") return send(200, { calls });
      if (req.method === "POST" && req.url === "/reset") return calls.splice(0), send(200, {});
      if (req.method !== "POST" || req.url !== "/v2/translate") return send(404, {});
      if (!req.headers.authorization?.startsWith("DeepL-Auth-Key ")) return send(403, { message: "Wrong key" });
      const { text, target_lang } = JSON.parse(raw) as { text: string[]; target_lang: string };
      calls.push(text);
      if (target_lang !== "AR" || text.some((t) => t.includes("FAIL_DEEPL"))) return send(500, {});
      send(200, {
        translations: text.map((t) =>
          ARABIC.test(t) ? { detected_source_language: "AR", text: t } : { detected_source_language: "EN", text: FAKE_PREFIX + t },
        ),
      });
    });
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}
