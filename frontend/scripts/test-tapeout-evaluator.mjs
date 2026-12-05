import assert from "node:assert/strict";

const base = process.env.GUIDED_TEST_URL ?? "http://127.0.0.1:3200";
for (let value = 0; value < 16; value += 1) {
  const input = `0x${value.toString(16).padStart(2, "0")}`;
  const response = await fetch(`${base}/api/tapeout-evaluate?input=${input}`);
  assert.equal(response.status, 200, `${input} status`);
  const result = await response.json();
  assert.equal(result.input, input);
  assert.equal(result.allowed, value === 15, `${input} eligibility`);
  assert.equal(result.outputs.combined, value === 15 ? 1 : 0);
  assert.equal(result.execution, "read-only eth_call");
  assert.equal(result.transactionHash, null);
  assert.equal(result.networkFee, "0");
}
const invalid = await fetch(`${base}/api/tapeout-evaluate?input=0xff`);
assert.equal(invalid.status, 400);
console.log("Live TapeOut evaluator passed all 16 input combinations and rejected invalid input; no transaction hash or fee returned.");
