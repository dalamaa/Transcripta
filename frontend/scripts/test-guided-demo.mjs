import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const base = process.env.GUIDED_TEST_URL ?? "http://127.0.0.1:3200";
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});

async function expectLiveEvaluation(page, label) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.getByRole("button", { name: "Evaluate on X Layer" }).click();
    const outcome = page.locator(".tapeout-evaluator .guided-result");
    await outcome.waitFor();
    if ((await outcome.textContent()).includes(label)) return;
    if (!(await outcome.textContent()).includes("Live result unavailable")) throw new Error("Unexpected TapeOut outcome");
  }
  throw new Error(`Live TapeOut processor did not return ${label} after three attempts`);
}

try {
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(base);
  assert.equal(await page.locator('a[href="/try"]').count() >= 1, true);
  await page.goto(`${base}/try`);
  await page.getByRole("heading", { name: "Request Selene's transcript" }).waitFor();
  assert.equal(await page.getByRole("button", { name: /Continue to review/ }).count(), 0);
  await page.getByRole("button", { name: "Use this record" }).click();
  assert.equal(await page.getByRole("button", { name: /Continue to review/ }).isDisabled(), true);
  await page.getByLabel("Receiving institution").selectOption("Northbridge Graduate School");
  await page.getByRole("button", { name: /Continue to review/ }).click();
  await page.getByText("Demonstration payment — no real funds charged.").waitFor();
  await page.getByRole("button", { name: /Confirm demonstration payment/ }).click();
  await page.getByText("CFU/TR/2026/0392").first().waitFor();
  assert.equal(await page.getByRole("button", { name: /View receiving institution/ }).isDisabled(), true);
  await page.getByRole("button", { name: "Open request" }).click();
  await page.getByText("Eligibility checked automatically").waitFor();
  await page.screenshot({ path: "../docs/screenshots/guided-institution-desktop.png", fullPage: true });
  await page.getByRole("button", { name: /View receiving institution/ }).click();
  await page.getByRole("button", { name: /Open transcript/ }).click();
  await page.getByRole("button", { name: /Verify transcript/ }).click();
  await page.getByText("Document integrity verified").waitFor();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download verified PDF/ }).click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), "selene-okoro-demonstration-transcript.pdf");
  const pdf = await readFile(await download.path());
  assert.equal(pdf.subarray(0, 8).toString(), "%PDF-1.4");
  assert.equal(pdf.includes(Buffer.from("CEDARFIELD UNIVERSITY")), true);
  assert.equal(pdf.includes(Buffer.from("CSC401")), true);
  await page.screenshot({ path: "../docs/screenshots/guided-verification-desktop.png", fullPage: true });
  await page.getByRole("button", { name: /Try an integrity check/ }).click();
  await page.getByRole("button", { name: "Change grade from A to B" }).click();
  await page.getByRole("button", { name: /Verify modified PDF/ }).click();
  await page.getByText("Verification failed as expected").waitFor();
  await page.reload();
  await page.getByText("Verification failed as expected").waitFor();
  await page.getByRole("button", { name: /Explore mainnet history/ }).click();
  await page.getByRole("heading", { name: "What the chain actually recorded" }).waitFor();
  assert.equal(await page.locator(".audit-timeline details").count(), 13);
  assert.equal(await page.getByRole("button", { name: /Evaluate TapeOut conditions/ }).isDisabled(), true);
  await page.locator(".audit-timeline details").filter({ hasText: "Academic record corrected" }).locator("summary").click();
  await page.getByText("No reason or supporting evidence commitment is present").waitFor();
  assert.equal(await page.getByRole("button", { name: /Evaluate TapeOut conditions/ }).isEnabled(), true);
  assert.equal(await page.locator('a[href="https://www.oklink.com/x-layer/evm/tx/0x503f0ddd1cc63e2307dcbf53d72c87e624872e9122755cea100129963ab5580e"]').count(), 1);
  await page.getByText("Configured issuer · Record version 4 → 5").waitFor();
  await page.screenshot({ path: "../docs/screenshots/guided-mainnet-history-desktop.png", fullPage: true });
  await page.getByRole("button", { name: /Evaluate TapeOut conditions/ }).click();
  assert.equal(await page.getByText("You've completed Selene's journey.").count(), 0);
  await expectLiveEvaluation(page, "Delivery eligible");
  await page.getByText("You've completed Selene's journey.").waitFor();
  await page.getByRole("checkbox", { name: /Correct payment/ }).uncheck();
  await expectLiveEvaluation(page, "Delivery not eligible");
  await page.screenshot({ path: "../docs/screenshots/guided-tapeout-desktop.png", fullPage: true });
  await page.route("**/api/tapeout-evaluate?**", (route) => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Live TapeOut evaluation is unavailable. No result was substituted." }) }));
  await page.getByRole("button", { name: "Evaluate on X Layer" }).click();
  await page.getByText("Live result unavailable").waitFor();
  assert.equal(await page.getByText("Delivery eligible", { exact: true }).count(), 0);
  await page.unroute("**/api/tapeout-evaluate?**");
  const popupPromise = page.waitForEvent("popup");
  await page.evaluate(() => window.open("/try", "_blank"));
  const duplicate = await popupPromise;
  await duplicate.getByRole("heading", { name: "What makes a delivery eligible?" }).waitFor();
  const copiedTab = await context.newPage();
  await copiedTab.goto(`${base}/try`);
  await copiedTab.getByRole("heading", { name: "Request Selene's transcript" }).waitFor();
  assert.equal(await copiedTab.getByText("Verification failed as expected").count(), 0);
  await copiedTab.evaluate(() => sessionStorage.setItem("transcripta.guided-demo.v1", JSON.stringify({ step: 8, highestStep: 8, recordSelected: false })));
  await copiedTab.reload();
  await copiedTab.getByRole("heading", { name: "Request Selene's transcript" }).waitFor();
  const sharedKeys = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("transcripta.guided-demo")));
  assert.deepEqual(sharedKeys, []);
  await page.getByRole("button", { name: "Reset" }).click();
  await page.getByRole("heading", { name: "Request Selene's transcript" }).waitFor();
  await duplicate.getByRole("heading", { name: "What makes a delivery eligible?" }).waitFor();
  await copiedTab.getByRole("heading", { name: "Request Selene's transcript" }).waitFor();
  await context.close();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(`${base}/try`);
  await mobilePage.getByRole("heading", { name: "Request Selene's transcript" }).waitFor();
  assert.equal(await mobilePage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await mobilePage.screenshot({ path: "../docs/screenshots/guided-graduate-mobile.png", fullPage: true });
  await mobile.close();
  console.log("Guided browser journey passed: controls, payment disclosure, institutional continuity, verification, download, tamper rejection, reload, isolation, reset, mobile width.");
} finally {
  await browser.close();
}
