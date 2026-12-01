// Negative retrieval proof. It must fail envelope authentication with a
// different recipient key; a successful read is a security-test failure.
const required = ["TAPERELAY_ENVELOPE", "MY_FILE_SECRET", "TAPERELAY_SERVERS"];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) {
  console.error(`missing ${missing.join(", ")}; no wrong-key retrieval was attempted`);
  process.exitCode = 1;
} else {
  const run = async () => {
    const [nodeMajor, nodeMinor] = process.versions.node.split(".").map(Number);
    if (nodeMajor < 22 || (nodeMajor === 22 && nodeMinor < 12)) {
      throw new Error(`TapeRelay SDK requires Node.js >=22.12.0; current runtime is ${process.version}`);
    }
    if (!/^[0-9a-f]{64}$/.test(process.env.MY_FILE_SECRET)) {
      throw new Error("MY_FILE_SECRET must be 32-byte lowercase hex and is never printed");
    }
    const { createClient, fromHex, publicKeyOf, readEncryptedFile } = await import("@taperelay/client");
    const wrongSecret = fromHex(process.env.MY_FILE_SECRET);
    wrongSecret[0] ^= 0xff;
    const servers = process.env.TAPERELAY_SERVERS.split(",").map((name) => name.trim()).filter(Boolean);
    try {
      await readEncryptedFile(
        createClient(),
        servers,
        process.env.TAPERELAY_ENVELOPE,
        [{ secretKey: wrongSecret, publicKey: publicKeyOf(wrongSecret) }],
      );
      throw new Error("wrong-key retrieval unexpectedly succeeded");
    } catch (error) {
      if (error?.message === "wrong-key retrieval unexpectedly succeeded") throw error;
      if (error?.code !== "commitment-mismatch") {
        throw new Error(`wrong-key test did not reach envelope authentication: ${error?.code ?? error?.message ?? String(error)}`);
      }
      console.log(JSON.stringify({
        evidence: "separate-process-wrong-key-rejected",
        rejected: true,
        errorCode: error?.code ?? null,
        errorMessage: error?.message ?? String(error),
      }, null, 2));
    } finally {
      wrongSecret.fill(0);
    }
  };
  run().catch((error) => {
    console.error(error?.stack ?? error);
    process.exitCode = 1;
  });
}
