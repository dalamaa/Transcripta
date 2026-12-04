// Fresh browser and API smoke test for the read-only submission build.
// Run against a localhost production server only.
const { chromium } = require("../frontend/node_modules/playwright");

const base = process.env.TRANSCRIPTA_CHECK_URL || "http://127.0.0.1:3317";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(base)) throw new Error("Localhost only");
const expectedRoutes = ["/", "/institution", "/graduate", "/recipient", "/verify", "/developers", "/demo"];
const deniedPosts = [
  ["/api/relay", { action: "tamper", reference: "test" }],
  ["/api/relay", { action: "restore", reference: "test", payload: {} }],
  ["/api/relay", { reference: "test", payload: {} }],
  ["/api/academic-records", { action: "reserve" }],
  ["/api/transcript-requests", { action: "enqueue-delivery" }],
  ["/api/local-transactions", { functionName: "approve" }],
  ["/api/admin/session", { token: "test" }],
];

(async () => {
  const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--no-sandbox"] });
  try {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      for (const path of expectedRoutes) {
        const response = await page.goto(`${base}${path}`, { waitUntil: "domcontentloaded" });
        if (response?.status() !== 200) throw new Error(`${viewport.width}px ${path}: HTTP ${response?.status()}`);
        await page.locator("main").first().waitFor();
        console.log(`${viewport.width}px ${path}: 200`);
      }
      await page.goto(`${base}/institution`, { waitUntil: "networkidle" });
      if (!(await page.getByText("Fictional product tour").count())) throw new Error("Preview label missing");
      if (await page.getByRole("button", { name: "Sign in" }).count()) throw new Error("Wallet sign-in is visible");
      if (viewport.width === 390) {
        await page.getByRole("button", { name: "Open navigation" }).click();
        await page.getByRole("button", { name: "Academic records", exact: true }).click();
        await page.getByText("Academic records", { exact: true }).first().waitFor();
        console.log("Mobile navigation: visible");
      }
      if (viewport.width === 1440) {
        for (const [section, expected] of [["Academic records", "Academic records"], ["Transcript deliveries", "Transcript deliveries"], ["Revenue", "Illustrative fees"]]) {
          await page.getByRole("button", { name: section, exact: true }).click();
          await page.getByText(expected, { exact: true }).first().waitFor();
          console.log(`Portal navigation ${section}: visible`);
        }
      }
      await page.goto(`${base}/recipient`, { waitUntil: "networkidle" });
      if (!(await page.getByText("Fictional example").count())) throw new Error("Recipient fiction label missing");
      if (await page.locator('a[href^="/verify?reference="]').count()) throw new Error("Fictional notification links to a fake verification reference");
      await context.close();
    }
    const context = await browser.newContext();
    for (const [path, body] of deniedPosts) {
      const response = await context.request.post(`${base}${path}`, { data: body });
      if (response.status() !== 403) throw new Error(`${path}: expected 403, got ${response.status()}`);
      console.log(`POST ${path}: 403`);
    }
    for (const path of ["/admin", "/demo/private-assets/phase2-recording", "/api/transcript-requests?requestId=0x" + "1".repeat(64)]) {
      const response = await context.request.get(`${base}${path}`);
      const expected = path.startsWith("/api/") ? 403 : 404;
      if (response.status() !== expected) throw new Error(`${path}: expected ${expected}, got ${response.status()}`);
      console.log(`GET ${path.split("?")[0]}: ${expected}`);
    }
    const health = await context.request.get(`${base}/api/relay?health=1`);
    if (health.status() !== 200 || JSON.stringify(await health.json()).includes('"endpoint"')) throw new Error("Public relay health exposed an internal endpoint");
    console.log("GET /api/relay?health=1: 200, internal endpoints hidden");
    await context.close();
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
