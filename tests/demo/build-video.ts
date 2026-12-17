/**
 * Post-production: trims the raw scene recordings, renders the chapter cards, normalises
 * everything to 1920x1080 / 30 fps / H.264 / yuv420p, writes the four scene MP4s and the combined
 * demo, verifies them with ffprobe and writes a timeline of where each mandatory action sits.
 *
 * Nothing is sped up and no action is cut: only the idle lead-in of each recording and the
 * trailing reload check are trimmed.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

import { createRequire } from "node:module";
const load = createRequire(__filename);
const ffmpeg = load("ffmpeg-static") as string;
const ffprobe = (load("ffprobe-static") as { path: string }).path;
const root = process.cwd();
const A = path.join(root, "demo-artifacts");
const RAW = path.join(A, "raw");
const TMP = path.join(A, "tmp");
const OUT = path.join(A, "videos");

const ENC = ["-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-r", "30", "-movflags", "+faststart", "-an"];
const run = (bin: string, args: string[]) => execFileSync(bin, args, { stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }).toString();

type Marks = Record<string, number>;
interface Session { code: string; scenes: Record<string, { marks: Marks }> }

/** [raw file, start (s), end (s)] for each clip, in order. `lead` = seconds kept before the first mark. */
function plan(session: Session) {
  const m = (name: string) => session.scenes[name].marks;
  return {
    resident1: { file: "01-resident-submission", from: m("01-resident-submission")["resident-dashboard"] - 0.5, to: m("01-resident-submission").end },
    admin: { file: "02-admin-approval", from: m("02-admin-approval")["admin-queue"] - 0.5, to: m("02-admin-approval").end },
    muni: { file: "03a-municipality-work", from: m("03a-municipality-work")["muni-list"] - 0.5, to: m("03a-municipality-work")["muni-evidence-submitted"] + 2.2 },
    verify: { file: "03b-admin-verifies", from: m("03b-admin-verifies")["admin-evidence-queue"] - 0.5, to: m("03b-admin-verifies").end },
    resident2: { file: "04-resident-followup", from: 0.9, to: m("04-resident-followup").end },
  };
}

function trim(file: string, from: number, to: number, out: string) {
  run(ffmpeg, ["-y", "-i", path.join(RAW, `${file}.webm`), "-ss", from.toFixed(2), "-to", to.toFixed(2),
    "-vf", "scale=1920:1080:flags=lanczos,setsar=1,fps=30", ...ENC, out]);
}

async function cards(titles: string[]) {
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || "chrome" });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const files: string[] = [];
  for (const [i, title] of titles.entries()) {
    const [role, ...rest] = title.split(" — ");
    await page.setContent(`<html><body style="margin:0;width:1920px;height:1080px;background:#141c2b;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Segoe UI',system-ui,sans-serif;color:#fff">
      <div style="font-size:30px;letter-spacing:.35em;text-transform:uppercase;color:#d65a32;font-weight:700">BaladEye</div>
      <div style="width:90px;height:4px;background:#d65a32;margin:34px 0"></div>
      <div style="font-size:78px;font-weight:700">${role}</div>
      <div style="font-size:50px;font-weight:400;margin-top:18px;color:#cfd6e4">${rest.join(" — ")}</div></body></html>`);
    const file = path.join(TMP, `card-${i}.png`);
    await page.screenshot({ path: file });
    files.push(file);
  }
  await browser.close();
  return files;
}

function cardClip(png: string, seconds: number, out: string) {
  run(ffmpeg, ["-y", "-loop", "1", "-i", png, "-t", String(seconds),
    "-vf", `scale=1920:1080,setsar=1,fps=30,fade=t=in:st=0:d=0.3,fade=t=out:st=${(seconds - 0.3).toFixed(2)}:d=0.3`, ...ENC, out]);
}

const concat = (parts: string[], out: string) => {
  const list = path.join(TMP, `${path.basename(out)}.txt`);
  writeFileSync(list, parts.map((p) => `file '${p.replace(/\\/g, "/")}'`).join("\n"));
  run(ffmpeg, ["-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", out]);
};

function probe(file: string) {
  const json = JSON.parse(run(ffprobe, ["-v", "error", "-show_streams", "-show_format", "-of", "json", file]));
  const v = json.streams.find((s: { codec_type: string }) => s.codec_type === "video");
  const [n, d] = String(v.avg_frame_rate).split("/").map(Number);
  return {
    file: path.relative(root, file), duration: +Number(json.format.duration).toFixed(2), size: statSync(file).size,
    width: v.width, height: v.height, fps: +(n / d).toFixed(2), codec: v.codec_name, profile: v.profile,
    pixFmt: v.pix_fmt, streams: json.streams.length,
  };
}

async function main() {
  const session = JSON.parse(readFileSync(path.join(RAW, "session.json"), "utf8")) as Session;
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });
  mkdirSync(OUT, { recursive: true });
  const p = plan(session);

  const titles = [
    "Resident — Reporting an Issue",
    "Administrator — Reviewing and Approving",
    "Municipality — Resolving the Issue",
    "Administrator — Confirming the repair",
    "Resident — Tracking the Outcome",
  ];
  const png = await cards(titles);
  const cardLen = [1.8, 1.8, 1.8, 1.2, 1.8];
  const card = png.map((f, i) => { const out = path.join(TMP, `card-${i}.mp4`); cardClip(f, cardLen[i], out); return out; });

  const clip = (k: keyof typeof p) => { const out = path.join(TMP, `${k}.mp4`); trim(p[k].file, p[k].from, p[k].to, out); return out; };
  const c = { resident1: clip("resident1"), admin: clip("admin"), muni: clip("muni"), verify: clip("verify"), resident2: clip("resident2") };

  // Scene files include their chapter card so each stands alone.
  const scenes = {
    "01-resident-submission.mp4": [card[0], c.resident1],
    "02-admin-approval.mp4": [card[1], c.admin],
    "03-municipality-resolution.mp4": [card[2], c.muni, card[3], c.verify],
    "04-resident-followup.mp4": [card[4], c.resident2],
  };
  for (const [name, parts] of Object.entries(scenes)) concat(parts, path.join(OUT, name));
  const full = path.join(OUT, "baladeye-full-demo.mp4");
  concat(Object.values(scenes).flat(), full);

  // Where each mandatory action sits in the final video.
  const dur = (f: string) => probe(f).duration;
  let offset = 0;
  const at = (clipKey: keyof typeof p, sceneName: string, label: string) => {
    const t = session.scenes[sceneName].marks[label];
    return +(offset + (t - p[clipKey].from)).toFixed(1);
  };
  const timeline: Record<string, number> = {};
  offset += dur(card[0]);
  timeline["resident: form complete, about to submit"] = at("resident1", "01-resident-submission", "form-complete");
  timeline["resident: submitted, status Pending"] = at("resident1", "01-resident-submission", "submitted-pending");
  timeline["resident: My Reports shows Pending"] = at("resident1", "01-resident-submission", "my-reports-pending");
  offset += dur(c.resident1) + dur(card[1]);
  timeline["admin: reviewing the pending report"] = at("admin", "02-admin-approval", "admin-reviewing");
  timeline["admin: approval confirmation dialog"] = at("admin", "02-admin-approval", "admin-approve-confirm");
  timeline["admin: report approved (toast)"] = at("admin", "02-admin-approval", "admin-approved");
  timeline["admin: assigned to municipality"] = at("admin", "02-admin-approval", "admin-assigned");
  offset += dur(c.admin) + dur(card[2]);
  timeline["municipality: opens the assigned report"] = at("muni", "03a-municipality-work", "muni-detail");
  timeline["municipality: progress update recorded"] = at("muni", "03a-municipality-work", "muni-progress");
  timeline["municipality: repair evidence submitted"] = at("muni", "03a-municipality-work", "muni-evidence-submitted");
  offset += dur(c.muni) + dur(card[3]);
  timeline["admin: reviewing repair evidence"] = at("verify", "03b-admin-verifies", "admin-evidence-review");
  timeline["admin: evidence approved, report Resolved"] = at("verify", "03b-admin-verifies", "admin-resolved");
  offset += dur(c.verify) + dur(card[4]);
  timeline["resident: sees Resolved in My Reports"] = at("resident2", "04-resident-followup", "resident-list-resolved");
  timeline["resident: report detail shows Resolved"] = at("resident2", "04-resident-followup", "resident-resolved");

  // Stills of the key moments, for the review report.
  mkdirSync(path.join(A, "screenshots"), { recursive: true });
  for (const [label, t] of Object.entries(timeline)) {
    const slug = label.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 60);
    run(ffmpeg, ["-y", "-ss", String(t + 0.3), "-i", full, "-frames:v", "1", path.join(A, "screenshots", `final-${slug}.png`)]);
  }

  const probes = [...Object.keys(scenes), "baladeye-full-demo.mp4"].map((n) => probe(path.join(OUT, n)));
  mkdirSync(path.join(A, "reports"), { recursive: true });
  writeFileSync(path.join(A, "reports", "video-probe.json"), JSON.stringify({ code: session.code, probes, timeline }, null, 2));
  // Decode every frame: a non-zero exit would mean a corrupt file.
  for (const n of [...Object.keys(scenes), "baladeye-full-demo.mp4"]) run(ffmpeg, ["-v", "error", "-i", path.join(OUT, n), "-f", "null", "-"]);
  console.log(JSON.stringify({ probes, timeline }, null, 2));
  rmSync(TMP, { recursive: true, force: true });
}

main().catch((e) => { console.error(e); process.exit(1); });
