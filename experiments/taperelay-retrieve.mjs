import { createHash } from "node:crypto";

// Separate-process recipient read. It needs only the public relay names,
// envelope hash and the recipient's encryption secret; no university backend
// or developer key is used. Do not place the secret in source control or logs.
const required = ["TAPERELAY_ENVELOPE", "MY_FILE_SECRET", "TAPERELAY_SERVERS"];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) {
  console.error(`missing ${missing.join(", ")}; no retrieval was attempted`);
  process.exitCode = 1;
} else {
  const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
  const run = async () => {
    const [nodeMajor, nodeMinor] = process.versions.node.split(".").map(Number);
    if (nodeMajor < 22 || (nodeMajor === 22 && nodeMinor < 12)) throw new Error(`TapeRelay SDK requires Node.js >=22.12.0; current runtime is ${process.version}`);
    if (!/^[0-9a-f]{64}$/.test(process.env.MY_FILE_SECRET)) throw new Error("MY_FILE_SECRET must be 32-byte lowercase hex and is never printed");
    const { createClient, fromHex, publicKeyOf, readEncryptedFile } = await import("@taperelay/client");
    const servers = process.env.TAPERELAY_SERVERS.split(",").map((name) => name.trim()).filter(Boolean);
    const secretKey = fromHex(process.env.MY_FILE_SECRET);
    const { bytes } = await readEncryptedFile(
      createClient(),
      servers,
      process.env.TAPERELAY_ENVELOPE,
      [{ secretKey, publicKey: publicKeyOf(secretKey) }],
    );
    console.log(JSON.stringify({
      evidence: "separate-process-read",
      envelopeSha256: process.env.TAPERELAY_ENVELOPE,
      retrievedBytes: bytes.length,
      retrievedPayloadSha256: sha256(bytes),
      note: "Compare this hash with the upload-side plaintext hash; the file key was not printed.",
    }, null, 2));
  };
  run().catch((error) => {
    console.error(error?.stack ?? error);
    process.exitCode = 1;
  });
}
