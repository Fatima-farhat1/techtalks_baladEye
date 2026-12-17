/**
 * Human-paced interaction for the recording. Everything still goes through real Playwright input
 * (mouse, keyboard, file chooser) on the unmodified app. The only addition is a recording-only
 * cursor drawn by an init script, because headless video capture has no pointer.
 */
import type { BrowserContext, Locator, Page } from "@playwright/test";
import type { Actor } from "../../e2e/helpers/lifecycle";

const CURSOR_SCRIPT = `
(() => {
  if (window.__demoCursor) return;
  const make = () => {
    const el = document.createElement('div');
    el.id = '__demo-cursor';
    el.style.cssText = 'position:fixed;left:0;top:0;width:28px;height:28px;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);transition:none;';
    el.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24"><path d="M3 2l7 19 2.6-7.4L20 11z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    const ring = document.createElement('div');
    ring.id = '__demo-ring';
    ring.style.cssText = 'position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid #d65a32;z-index:2147483646;pointer-events:none;opacity:0;';
    (document.body || document.documentElement).append(ring, el);
    window.__demoCursor = true;
    addEventListener('mousemove', (e) => { el.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)'; ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', () => { ring.style.transition = 'none'; ring.style.opacity = '1'; ring.style.transform = 'scale(.5)'; requestAnimationFrame(() => { ring.style.transition = 'opacity .45s, transform .45s'; ring.style.opacity = '0'; ring.style.transform = 'scale(1.3)'; }); }, true);
  };
  if (document.body) make(); else addEventListener('DOMContentLoaded', make);
})();`;

export async function addCursor(context: BrowserContext) {
  await context.addInitScript(CURSOR_SCRIPT);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function humanActor(page: Page): Actor {
  let at = { x: 960, y: 540 };

  async function glide(to: { x: number; y: number }) {
    const distance = Math.hypot(to.x - at.x, to.y - at.y);
    const steps = Math.max(10, Math.min(38, Math.round(distance / 22)));
    // Ease in-out so the pointer accelerates and settles like a hand.
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      await page.mouse.move(at.x + (to.x - at.x) * e, at.y + (to.y - at.y) * e);
      await sleep(10);
    }
    at = to;
  }

  async function reveal(target: Locator) {
    await target.evaluate((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < 90 || r.bottom > innerHeight - 40) el.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    await sleep(650);
  }

  async function point(target: Locator) {
    await reveal(target);
    const box = await target.boundingBox();
    if (!box) throw new Error("Target has no box");
    return { x: box.x + box.width / 2 + (Math.random() - 0.5) * Math.min(12, box.width / 4), y: box.y + box.height / 2 };
  }

  return {
    async click(target) {
      await glide(await point(target));
      await sleep(120);
      await page.mouse.down();
      await sleep(70);
      await page.mouse.up();
      await sleep(250);
    },
    async type(target, text) {
      await this.click(target);
      await page.keyboard.type(text, { delay: 11 });
      await sleep(250);
    },
    async upload(p, button, file) {
      const chooser = p.waitForEvent("filechooser");
      await this.click(button);
      await (await chooser).setFiles(file);
      await sleep(600);
    },
    hold: async (ms = 800) => { await sleep(ms); },
    async scrollTo(target) {
      await target.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
      await sleep(700);
    },
  };
}
