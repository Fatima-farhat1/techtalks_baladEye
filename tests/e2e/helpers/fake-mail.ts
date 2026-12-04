/**
 * A minimal SMTP server that keeps every message in memory, started by start-server.ts so the
 * app's emails never leave this computer. Read them over HTTP:
 *   GET  /messages -> { messages: { to: string[]; data: string }[] }
 *   POST /reset    clears them
 */
import { createServer as createHttp, type Server as HttpServer } from "node:http";
import { createServer as createTcp, type Server as TcpServer } from "node:net";

export interface CaughtMail {
  to: string[];
  data: string;
}

export async function startFakeMail(smtpPort: number, httpPort: number): Promise<{ close: () => void }> {
  const messages: CaughtMail[] = [];

  const smtp: TcpServer = createTcp((socket) => {
    let to: string[] = [];
    let data: string | null = null;
    let buffer = "";
    const reply = (line: string) => socket.write(`${line}\r\n`);
    reply("220 fake-mail ready");
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      let end;
      while ((end = data === null ? buffer.indexOf("\r\n") : buffer.indexOf("\r\n.\r\n")) !== -1) {
        if (data !== null) {
          messages.push({ to, data: buffer.slice(0, end) });
          buffer = buffer.slice(end + 5);
          data = null;
          to = [];
          reply("250 queued");
          continue;
        }
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const command = line.slice(0, 4).toUpperCase();
        if (command === "EHLO" || command === "HELO") reply("250 fake-mail");
        else if (command === "RCPT") to.push(line.replace(/^RCPT TO:\s*<?([^>]*)>?.*$/i, "$1"));
        if (command === "RCPT" || command === "MAIL" || command === "RSET" || command === "NOOP") reply("250 ok");
        else if (command === "DATA") { data = ""; reply("354 go ahead"); }
        else if (command === "QUIT") { reply("221 bye"); socket.end(); }
        else if (command !== "EHLO" && command !== "HELO") reply("250 ok");
      }
    });
    socket.on("error", () => {});
  });

  const http: HttpServer = createHttp((req, res) => {
    res.setHeader("Content-Type", "application/json");
    if (req.method === "POST" && req.url === "/reset") messages.splice(0);
    res.end(JSON.stringify({ messages }));
  });

  await Promise.all([
    new Promise<void>((resolve) => smtp.listen(smtpPort, "127.0.0.1", resolve)),
    new Promise<void>((resolve) => http.listen(httpPort, "127.0.0.1", resolve)),
  ]);
  return { close: () => { smtp.close(); http.close(); } };
}
