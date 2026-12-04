import { mkdir } from "node:fs/promises";
import { chromium } from "../frontend/node_modules/playwright/index.mjs";

const APP = process.env.VERIFIGATE_APP_URL ?? "http://127.0.0.1:3100";
const OUT = process.env.TRANSCRIPTA_PRESENTATION_CAPTURE_DIR ?? "/private/tmp/transcripta-phase2-capture";
const FRAME_DIR = `${OUT}/frames`;
const CHECKPOINTS = [0, 12, 25, 56, 70, 83, 96, 107];
const PRESENTATION_DURATION = 107.4;
const FRAME_RATE = 5;
const CHROME = process.env.TRANSCRIPTA_CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const browser = await chromium.launch({
  headless: true,
  executablePath: CHROME,
});
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await context.newPage();

const waitForPaint = async () => {
  await page.evaluate(() => new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const timeout = setTimeout(finish, 350);
    const video = document.querySelector(".phase2-recording");
    if (!video || video.readyState < 2) {
      return;
    }
    if (typeof video.requestVideoFrameCallback === "function") {
      video.requestVideoFrameCallback(() => {
        clearTimeout(timeout);
        finish();
      });
      return;
    }
  }));
};

const setTime = async (seconds) => {
  await page.locator(".timeline-label input").evaluate((input, value) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(input, String(value));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, seconds);
  await page.waitForFunction((value) => {
    const video = document.querySelector(".phase2-recording");
    if (!video) return value < 25 || value >= 70.2;
    const target = value <= 25 ? 0 : Math.min(49.72, (value - 25) * 1.1);
    return video.readyState >= 1 && video.videoWidth > 0 && Math.abs(video.currentTime - target) < 0.25;
  }, seconds, { timeout: 10000 });
  await waitForPaint();
  await page.waitForTimeout(250);
};

await mkdir(OUT, { recursive: true });
await mkdir(FRAME_DIR, { recursive: true });
await page.goto(`${APP}/demo/presentation`, { waitUntil: "networkidle" });

for (const time of CHECKPOINTS) {
  await setTime(time);
  await page.screenshot({ path: `${OUT}/checkpoint-${String(time).padStart(3, "0")}.png`, type: "png" });
}

await page.goto(`${APP}/demo/presentation`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Recording mode" }).click();
await page.keyboard.press("Space");
await page.waitForFunction(() => document.querySelector(".recording-indicator")?.textContent?.includes("Recording mode"));

const frameCount = Math.ceil(PRESENTATION_DURATION * FRAME_RATE) + 1;
const captureStartedAt = performance.now();
for (let frame = 0; frame < frameCount; frame += 1) {
  await page.screenshot({
    path: `${FRAME_DIR}/frame-${String(frame).padStart(5, "0")}.jpg`,
    type: "jpeg",
    quality: 88,
  });
  const nextFrameAt = captureStartedAt + ((frame + 1) * 1000) / FRAME_RATE;
  const wait = nextFrameAt - performance.now();
  if (wait > 0) await page.waitForTimeout(wait);
}

await browser.close();
console.log(JSON.stringify({
  checkpoints: CHECKPOINTS.map((time) => `checkpoint-${String(time).padStart(3, "0")}.png`),
  frameCount,
  frameRate: FRAME_RATE,
  durationSeconds: PRESENTATION_DURATION,
  output: OUT,
}, null, 2));
