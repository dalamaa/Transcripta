import { createHash } from "node:crypto";

// Credentialed TapeRelay path. It is intentionally opt-in and refuses to run
// without a developer key, a circuit name, and an explicit confirmation flag.
// The key is read from the environment and is never printed or written.
const transcript = new TextEncoder().encode(
  "Fictional VerifiGate transcript\nsubject=alice\nverdict=approved\n",
);

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function main() {
  const [nodeMajor, nodeMinor] = process.versions.node.split(".").map(Number);
  if (nodeMajor < 22 || (nodeMajor === 22 && nodeMinor < 12)) {
    throw new Error(`TapeRelay SDK requires Node.js >=22.12.0; current runtime is ${process.version}`);
  }
  if (process.env.CONFIRM_TAPERELAY_UPLOAD !== "1") {
    throw new Error("upload disabled; set CONFIRM_TAPERELAY_UPLOAD=1 explicitly after reviewing the transaction-free storage action");
  }
  const developerKey = process.env.TAPERELAY_KEY;
  const circuit = process.env.TAPERELAY_CIRCUIT;
  const secretHex = process.env.MY_FILE_SECRET;
  if (!developerKey || !circuit || !/^[0-9a-f]{64}$/.test(secretHex ?? "")) {
    throw new Error("TAPERELAY_KEY, TAPERELAY_CIRCUIT and MY_FILE_SECRET are required; secrets are never printed");
  }

  const {
    createClient,
    developerKeyAuth,
    fromHex,
    planEncryptedFile,
    publicKeyOf,
    readEncryptedFile,
    serversOfKey,
    uploadToServers,
  } = await import("@taperelay/client");

  const auth = developerKeyAuth(developerKey);
  const servers = serversOfKey(developerKey);
  const secretKey = fromHex(secretHex);
  const keys = { secretKey, publicKey: publicKeyOf(secretKey) };
  const plan = await planEncryptedFile(transcript, {
    name: "verifigate-fictional-transcript.txt",
    contentType: "text/plain",
    from: circuit,
    selfKey: keys.publicKey,
    wholeSha256: true,
  });

  const uploadClient = createClient();
  const upload = await uploadToServers(uploadClient, servers, auth, null, { plan });
  if (!upload.stored) {
    await upload.settled;
    plan.dispose();
    throw new Error(`TapeRelay did not accept enough replicas: ${upload.message}`);
  }
  const settled = await upload.settled;

  // This is a separate client object and read path. The standalone
  // taperelay-retrieve.mjs script provides a second-process retrieval path.
  const retrievalClient = createClient();
  const retrieved = await readEncryptedFile(retrievalClient, servers, plan.envelope.sha256, [keys]);
  const expectedHash = sha256(transcript);
  const actualHash = sha256(retrieved.bytes);
  const result = {
    evidence: "credentialed-sdk-upload-and-separate-client-read",
    stored: upload.stored,
    replicas: settled,
    envelopeSha256: plan.envelope.sha256,
    expectedPlaintextSha256: expectedHash,
    retrievedPlaintextSha256: actualHash,
    hashMatches: expectedHash === actualHash,
    retrievalIndependentOfUniversityBackend: "readEncryptedFile only used the configured relay server list and the recipient key pair after upload",
  };
  plan.dispose();
  if (!result.hashMatches) throw new Error(`retrieved payload hash mismatch: ${JSON.stringify(result)}`);
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error?.stack ?? error);
  process.exitCode = 1;
});
