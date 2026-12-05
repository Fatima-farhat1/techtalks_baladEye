/**
 * Writes a results table to the GitHub Actions run page (GITHUB_STEP_SUMMARY).
 * Used only on CI (see playwright.config.ts); does nothing when the variable is missing.
 */
import { appendFileSync } from "node:fs";
import path from "node:path";
import type { FullResult, Reporter, TestCase, TestResult } from "@playwright/test/reporter";

type Row = { file: string; title: string; status: string; ms: number; error?: string };

const ICON: Record<string, string> = { passed: "✅", failed: "❌", timedOut: "⏱️", skipped: "⏭️", interrupted: "⛔", flaky: "⚠️" };

export default class SummaryReporter implements Reporter {
  private rows = new Map<string, Row>();

  onTestEnd(test: TestCase, result: TestResult) {
    const outcome = test.outcome();
    this.rows.set(test.id, {
      file: path.basename(test.location.file),
      title: test.title,
      status: outcome === "flaky" ? "flaky" : outcome === "skipped" ? "skipped" : result.status,
      ms: result.duration,
      error: result.error?.message?.split("\n")[0]?.replace(/\u001b\[[0-9;]*m/g, ""),
    });
  }

  onEnd(result: FullResult) {
    const file = process.env.GITHUB_STEP_SUMMARY;
    if (!file) return;
    const rows = [...this.rows.values()];
    const count = (s: string) => rows.filter((r) => r.status === s).length;
    const escape = (s: string) => s.replace(/\|/g, "\\|").slice(0, 200);

    const byFile = new Map<string, Row[]>();
    for (const row of rows) byFile.set(row.file, [...(byFile.get(row.file) ?? []), row]);

    const lines = [
      `## Playwright: ${result.status === "passed" ? "✅ all passed" : `❌ ${result.status}`}`,
      "",
      `**${count("passed")}** passed · **${count("failed") + count("timedOut")}** failed · **${count("flaky")}** flaky · **${count("skipped")}** skipped`,
      "",
      "| Spec | Passed | Failed | Time |",
      "|---|---|---|---|",
      ...[...byFile].sort().map(([name, list]) => {
        const failed = list.filter((r) => r.status === "failed" || r.status === "timedOut").length;
        const seconds = (list.reduce((sum, r) => sum + r.ms, 0) / 1000).toFixed(1);
        return `| ${failed ? "❌" : "✅"} ${name} | ${list.length - failed} | ${failed} | ${seconds}s |`;
      }),
    ];

    const problems = rows.filter((r) => r.status !== "passed" && r.status !== "skipped");
    if (problems.length) {
      lines.push("", "### Failed or flaky", "", "| | Test | Error |", "|---|---|---|");
      for (const r of problems) lines.push(`| ${ICON[r.status] ?? r.status} | ${escape(`${r.file} › ${r.title}`)} | ${escape(r.error ?? "")} |`);
    }
    lines.push("", "Download the **playwright-report** artifact below and open `index.html` for steps, screenshots and traces.", "");
    appendFileSync(file, lines.join("\n"));
  }
}
