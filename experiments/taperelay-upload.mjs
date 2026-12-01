import { createHash, createCipheriv } from "node:crypto";

// TapeRelay upload/retrieval probe.
// Default mode is deliberately non-mutating: it reads public node info, creates
// a local encrypted fictional transcript, and sends one unauthenticated probe
// to document the exact server-side blocker. A real upload is opt-in and still
// requires a developer key, a configured circuit, and the caller's confirmation.

const NODE = "https://relay1.taperelay.com";
const fictionalTranscript = Buffer.from(
  "Fictional VerifiGate transcript\nsubject=alice\nverdict=approved\n",
  "utf8",
);

function encryptLocally(plaintext) {
  // Deterministic test-only key/IV keep the negative-probe hash reproducible.
  // This is fictional data and is not a production encryption-key pattern.
  const key = createHash("sha256").update("verifigate-taperelay-negative-probe").digest();
  const iv = Buffer.from("VG-test-iv01", "utf8");
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ciphertext]);
}

async function publicProbe(encryptedPayload) {
  const infoResponse = await fetch(`${NODE}/v1/info`);
  const infoBody = await infoResponse.text();

  // No account, API key, circuit, or object registration is supplied. This is
  // intentionally expected to fail and cannot create a stored object. The
  // body is ciphertext generated locally above, never plaintext.
  const uploadResponse = await fetch(`${NODE}/v1/objects`, {
    method: "POST",
    headers: { "content-type": "application/octet-stream" },
    body: encryptedPayload,
  });
  const uploadBody = await uploadResponse.text();

  return {
    info: { status: infoResponse.status, body: JSON.parse(infoBody) },
    unauthenticatedUploadProbe: { status: uploadResponse.status, body: uploadBody },
  };
}

async function credentialedUpload() {
  if (process.env.CONFIRM_TAPERELAY_UPLOAD !== "1") {
    throw new Error("credentialed upload disabled; set CONFIRM_TAPERELAY_UPLOAD=1 explicitly");
  }
  if (!process.env.TAPERELAY_KEY || !/^[0-9a-f]{64}$/.test(process.env.MY_FILE_SECRET ?? "")) {
    throw new Error("TAPERELAY_KEY and MY_FILE_SECRET are required; secrets are never printed");
  }

  // Loaded only after the explicit opt-in. The official SDK performs local
  // encryption, uploads to the nodes named by the developer key, and verifies
  // every block on readback.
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

  const client = createClient();
  const auth = developerKeyAuth(process.env.TAPERELAY_KEY);
  const servers = serversOfKey(process.env.TAPERELAY_KEY);
  const secretKey = fromHex(process.env.MY_FILE_SECRET);
  const keys = { secretKey, publicKey: publicKeyOf(secretKey) };
  const bytes = new TextEncoder().encode(fictionalTranscript.toString("utf8"));
  const plan = await planEncryptedFile(bytes, {
    name: "verifigate-fictional-transcript.txt",
    contentType: "text/plain",
    from: auth.account,
    selfKey: keys.publicKey,
  });
  const up = await uploadToServers(client, servers, auth, null, { plan });
  if (!up.stored) {
    throw new Error(`TapeRelay did not store the object: ${up.message}`);
  }

  const envelope = plan.envelope.sha256;
  const { bytes: retrieved } = await readEncryptedFile(client, servers, envelope, [keys]);
  const expectedHash = createHash("sha256").update(fictionalTranscript).digest("hex");
  const actualHash = createHash("sha256").update(retrieved).digest("hex");
  await up.settled;
  plan.dispose();
  return { stored: up.stored, envelope, expectedHash, actualHash, hashMatches: expectedHash === actualHash };
}

async function main() {
  const encrypted = encryptLocally(fictionalTranscript);
  const result = {
    node: NODE,
    nodeRuntime: process.version,
    localEncryptedPayloadBytes: encrypted.length,
    localEncryptedPayloadSha256: createHash("sha256").update(encrypted).digest("hex"),
    note: "Ciphertext is sent only in the unauthenticated negative probe; no object was accepted or stored.",
  };

  result.publicProbe = await publicProbe(encrypted);
  if (process.env.TAPERELAY_KEY || process.env.CONFIRM_TAPERELAY_UPLOAD === "1") {
    result.credentialed = await credentialedUpload();
  } else {
    result.blocker = [
      "No TAPERELAY_KEY was provided; no authenticated upload could be attempted.",
      "No X Layer circuit/discovery record is configured for this experiment.",
      "The official SDK requires Node.js >=22.12.0; this environment is older.",
    ];
  }
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error?.stack ?? error);
  process.exitCode = 1;
});
