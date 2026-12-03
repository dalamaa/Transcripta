import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  createPublicClient,
  createWalletClient,
  encodeAbiParameters,
  http,
  keccak256,
  parseEventLogs,
} from "viem";
import { mnemonicToAccount } from "viem/accounts";

// This worker is deliberately local-only. It is used by the isolated Anvil
// demonstration to prove that a paid request does not depend on a mounted
// browser component after the institutional certification transaction.
const rpcUrl = process.env.NEXT_PUBLIC_LOCAL_RPC_URL ?? "http://127.0.0.1:8545";
const vaultAddress = process.env.LOCAL_ORCHESTRATOR_VAULT_ADDRESS;
const mnemonic = process.env.NEXT_PUBLIC_LOCAL_DEMO_MNEMONIC;
const appUrl =
  process.env.LOCAL_ORCHESTRATOR_APP_URL ?? "http://127.0.0.1:3000";
const relayEndpoints = (process.env.VERIFIGATE_RELAY_ENDPOINTS ?? "")
  .split(",")
  .map((value) => value.trim().replace(/\/$/, ""))
  .filter(Boolean);
const queueDirectory =
  process.env.TRANSCRIPTA_ORCHESTRATION_DIR ??
  join(process.cwd(), ".local-orchestration");
const intervalMs = Number(process.env.LOCAL_ORCHESTRATOR_INTERVAL_MS ?? 1000);

if (!vaultAddress || !mnemonic)
  throw new Error(
    "LOCAL_ORCHESTRATOR_VAULT_ADDRESS and NEXT_PUBLIC_LOCAL_DEMO_MNEMONIC are required.",
  );

const chain = {
  id: 31337,
  name: "Local Anvil",
  nativeCurrency: { name: "Fork OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [rpcUrl] } },
};

const vaultAbi = [
  {
    type: "function",
    name: "certified",
    stateMutability: "view",
    inputs: [{ name: "credentialId", type: "bytes32" }],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "credentialState",
    stateMutability: "view",
    inputs: [{ name: "credentialId", type: "bytes32" }],
    outputs: [
      { name: "state", type: "bytes" },
      { name: "version", type: "uint64" },
      { name: "revoked", type: "bool" },
    ],
  },
  {
    type: "function",
    name: "credentialDetails",
    stateMutability: "view",
    inputs: [{ name: "credentialId", type: "bytes32" }],
    outputs: [
      { name: "transcriptHash", type: "bytes32" },
      { name: "recipient", type: "address" },
      { name: "version", type: "uint64" },
      { name: "deliveryNonce", type: "uint64" },
      { name: "revoked", type: "bool" },
    ],
  },
  {
    type: "function",
    name: "recipientKeyId",
    stateMutability: "view",
    inputs: [{ name: "credentialId", type: "bytes32" }],
    outputs: [{ type: "bytes32" }],
  },
  {
    type: "function",
    name: "paidRequests",
    stateMutability: "view",
    inputs: [{ name: "requestId", type: "bytes32" }],
    outputs: [
      { name: "requester", type: "address" },
      { name: "destination", type: "bytes32" },
      { name: "amount", type: "uint256" },
      { name: "exists", type: "bool" },
      { name: "consumed", type: "bool" },
    ],
  },
  {
    type: "function",
    name: "computeAuthorizationId",
    stateMutability: "view",
    inputs: [
      { name: "credentialId", type: "bytes32" },
      { name: "destination", type: "bytes32" },
      { name: "nonce", type: "uint64" },
    ],
    outputs: [{ type: "bytes32" }],
  },
  {
    type: "function",
    name: "deliveryPolicy",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "address" }],
  },
  {
    type: "function",
    name: "requestDeliveryForPaidRequest",
    stateMutability: "nonpayable",
    inputs: [
      { name: "requestId", type: "bytes32" },
      { name: "credentialId", type: "bytes32" },
      { name: "destination", type: "bytes32" },
      { name: "expectedVersion", type: "uint64" },
      { name: "keyId", type: "bytes32" },
    ],
    outputs: [{ name: "authorizationId", type: "bytes32" }],
  },
  {
    type: "event",
    name: "DeliveryAuthorized",
    anonymous: false,
    inputs: [
      { indexed: true, name: "credentialId", type: "bytes32" },
      { indexed: true, name: "recipient", type: "address" },
      { indexed: true, name: "destination", type: "bytes32" },
      { indexed: false, name: "authorizationId", type: "bytes32" },
      { indexed: false, name: "transcriptHash", type: "bytes32" },
      { indexed: false, name: "credentialVersion", type: "uint64" },
      { indexed: false, name: "deliveryNonce", type: "uint64" },
    ],
  },
  {
    type: "event",
    name: "DeliveryPolicyEvaluated",
    anonymous: false,
    inputs: [
      { indexed: true, name: "credentialId", type: "bytes32" },
      { indexed: false, name: "inputs", type: "bytes1" },
      { indexed: false, name: "allowed", type: "bool" },
      { indexed: false, name: "expectedVersion", type: "uint64" },
      { indexed: false, name: "currentVersion", type: "uint64" },
    ],
  },
  {
    type: "event",
    name: "PaidRequestConsumed",
    anonymous: false,
    inputs: [
      { indexed: true, name: "requestId", type: "bytes32" },
      { indexed: true, name: "credentialId", type: "bytes32" },
      { indexed: false, name: "authorizationId", type: "bytes32" },
    ],
  },
];

const policyAbi = [
  {
    type: "function",
    name: "processor",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "address" }],
  },
  {
    type: "function",
    name: "circuitId",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
];

const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
const graduateAccount = mnemonicToAccount(mnemonic, { addressIndex: 4 });
const walletClient = createWalletClient({
  account: graduateAccount,
  chain,
  transport: http(rpcUrl),
});
const paidConsumedEvent = vaultAbi.find(
  (item) => item.type === "event" && item.name === "PaidRequestConsumed",
);

function predictedAuthorizationId(
  credentialId,
  destination,
  details,
  version,
  keyId,
  nonce,
) {
  return keccak256(
    encodeAbiParameters(
      [
        { type: "uint256" },
        { type: "address" },
        { type: "bytes32" },
        { type: "address" },
        { type: "bytes32" },
        { type: "bytes32" },
        { type: "uint64" },
        { type: "bytes32" },
        { type: "uint64" },
      ],
      [
        BigInt(chain.id),
        vaultAddress,
        credentialId,
        details[1],
        destination,
        details[0],
        version,
        keyId,
        nonce,
      ],
    ),
  );
}

function sameValue(actual, expected, label) {
  if (String(actual ?? "").toLowerCase() !== String(expected).toLowerCase()) {
    throw new Error(`Queued ${label} does not match on-chain delivery evidence.`);
  }
}

function validateEnvelopeBinding(envelope, expected) {
  if (!envelope || typeof envelope !== "object") {
    throw new Error("Queued delivery envelope is missing.");
  }
  sameValue(envelope.requestId, expected.requestId, "request reference");
  sameValue(envelope.credentialId, expected.credentialId, "credential");
  sameValue(envelope.authorizationId, expected.authorizationId, "authorization");
  sameValue(envelope.reference, expected.authorizationId, "delivery reference");
  sameValue(envelope.destination, expected.destination, "destination");
  sameValue(envelope.recipientKeyId, expected.recipientKeyId, "recipient identity");
  sameValue(envelope.transcriptHash, expected.transcriptHash, "transcript hash");
  sameValue(envelope.documentHash, expected.transcriptHash, "document hash");
  sameValue(
    envelope.secureDocument?.documentHash,
    expected.transcriptHash,
    "encrypted document hash",
  );
  if (Number(envelope.deliveryNonce) !== Number(expected.deliveryNonce)) {
    throw new Error("Queued delivery nonce does not match on-chain delivery evidence.");
  }
}

async function atomicWrite(path, value) {
  const temporaryPath = `${path}.tmp`;
  await writeFile(temporaryPath, JSON.stringify(value), {
    encoding: "utf8",
    mode: 0o600,
  });
  await rename(temporaryPath, path);
}

async function loadJob(path) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return undefined;
  }
}

async function findConsumedReceipt(requestId) {
  const latest = await publicClient.getBlockNumber();
  const fromBlock = latest > 100n ? latest - 100n : 0n;
  const logs = await publicClient.getLogs({
    address: vaultAddress,
    event: paidConsumedEvent,
    fromBlock,
    toBlock: "latest",
  });
  const match = logs.find(
    (log) =>
      String(log.args.requestId).toLowerCase() === requestId.toLowerCase(),
  );
  return match?.transactionHash
    ? await publicClient.getTransactionReceipt({ hash: match.transactionHash })
    : undefined;
}

async function relay(envelope, authorizationId) {
  for (const endpoint of relayEndpoints) {
    try {
      const response = await fetch(`${endpoint}/objects`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reference: authorizationId, payload: envelope }),
      });
      if (response.ok) return await response.json();
      if (response.status === 409) {
        const existing = await fetch(`${endpoint}/objects/${authorizationId}`);
        if (existing.ok)
          return {
            accepted: true,
            idempotent: true,
            storage: "independent-local-node",
          };
      }
    } catch {
      // Continue to the next configured replica and finally the application relay boundary.
    }
  }
  let lastError = "Encrypted test transport did not accept the payload.";
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const response = await fetch(`${appUrl}/api/relay`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reference: authorizationId, payload: envelope }),
      });
      if (response.ok) return await response.json();
      lastError = await response.text();
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
  }
  try {
    const existing = await fetch(
      `${appUrl}/api/relay?reference=${authorizationId}`,
    );
    if (existing.ok) {
      const body = await existing.json();
      if (
        body.payload?.authorizationId?.toLowerCase() ===
        authorizationId.toLowerCase()
      )
        return { accepted: true, idempotent: true, storage: body.storage };
    }
  } catch {
    // Return the original transport error below.
  }
  throw new Error(lastError);
}

async function processJob(path) {
  const job = await loadJob(path);
  if (!job || job.status === "delivered" || job.status === "failed") return;
  if (job.nextAttemptAt && Date.parse(job.nextAttemptAt) > Date.now()) return;

  const requestId = String(job.requestId);
  let paid;
  try {
    paid = await publicClient.readContract({
      address: vaultAddress,
      abi: vaultAbi,
      functionName: "paidRequests",
      args: [requestId],
    });
    if (!paid[3])
      throw new Error("The on-chain paid request commitment is not available.");

    let receipt;
    let authorizationId = String(job.authorizationId);
    let deliveryNonce = Number(job.deliveryNonce ?? 0);
    let policyInputs;
    let policyAllowed;
    if (paid[4]) {
      receipt = job.transactionHash
        ? await publicClient.getTransactionReceipt({
            hash: job.transactionHash,
          })
        : await findConsumedReceipt(requestId);
      if (!receipt)
        throw new Error(
          "The paid request is consumed but its authorization receipt could not be found.",
        );
      const logs = parseEventLogs({
        abi: vaultAbi,
        logs: receipt.logs,
        strict: false,
      });
      const consumed = logs.find(
        (log) => log.eventName === "PaidRequestConsumed",
      );
      const delivery = logs.find(
        (log) => log.eventName === "DeliveryAuthorized",
      );
      const policy = logs.find(
        (log) => log.eventName === "DeliveryPolicyEvaluated",
      );
      if (!consumed || !delivery || !policy) {
        throw new Error(
          "The consumed request is missing its delivery or policy evidence.",
        );
      }
      authorizationId = String(
        consumed?.args.authorizationId ?? authorizationId,
      );
      deliveryNonce = Number(delivery?.args.deliveryNonce ?? deliveryNonce);
      policyInputs = String(policy?.args.inputs ?? "0x00");
      policyAllowed = Boolean(policy?.args.allowed ?? true);
      const registeredKey = await publicClient.readContract({
        address: vaultAddress,
        abi: vaultAbi,
        functionName: "recipientKeyId",
        args: [delivery.args.credentialId],
      });
      sameValue(job.credentialId, delivery.args.credentialId, "credential");
      sameValue(job.destination, delivery.args.destination, "destination");
      sameValue(job.recipientKeyId, registeredKey, "recipient identity");
      validateEnvelopeBinding(job.envelope, {
        requestId,
        credentialId: delivery.args.credentialId,
        authorizationId,
        destination: delivery.args.destination,
        recipientKeyId: registeredKey,
        transcriptHash: delivery.args.transcriptHash,
        deliveryNonce,
      });
    } else {
      const certified = await publicClient.readContract({
        address: vaultAddress,
        abi: vaultAbi,
        functionName: "certified",
        args: [job.credentialId],
      });
      const state = await publicClient.readContract({
        address: vaultAddress,
        abi: vaultAbi,
        functionName: "credentialState",
        args: [job.credentialId],
      });
      if (!certified && state[0].toLowerCase() !== "0x07") return;
      if (state[2] || state[1].toString() !== String(job.expectedVersion))
        throw new Error(
          "The certified record version is no longer the queued version.",
        );
      const details = await publicClient.readContract({
        address: vaultAddress,
        abi: vaultAbi,
        functionName: "credentialDetails",
        args: [job.credentialId],
      });
      const registeredKey = await publicClient.readContract({
        address: vaultAddress,
        abi: vaultAbi,
        functionName: "recipientKeyId",
        args: [job.credentialId],
      });
      sameValue(paid[0], details[1], "requester");
      sameValue(paid[1], job.destination, "paid destination");
      sameValue(job.keyId, registeredKey, "recipient identity");
      const predicted = certified
        ? await publicClient.readContract({
            address: vaultAddress,
            abi: vaultAbi,
            functionName: "computeAuthorizationId",
            args: [job.credentialId, job.destination, details[3] + 1n],
          })
        : predictedAuthorizationId(
            job.credentialId,
            job.destination,
            details,
            BigInt(job.expectedVersion),
            job.keyId,
            details[3] + 1n,
          );
      if (predicted.toLowerCase() !== String(job.authorizationId).toLowerCase())
        throw new Error(
          "The queued authorization preimage no longer matches current CredentialVault state.",
        );
      job.status = "processing_delivery";
      job.attempts = Number(job.attempts ?? 0) + 1;
      job.updatedAt = new Date().toISOString();
      await atomicWrite(path, job);
      const hash = await walletClient.writeContract({
        address: vaultAddress,
        abi: vaultAbi,
        functionName: "requestDeliveryForPaidRequest",
        args: [
          requestId,
          job.credentialId,
          job.destination,
          BigInt(job.expectedVersion),
          job.keyId,
        ],
      });
      receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success")
        throw new Error(
          "The TapeOut delivery authorization transaction reverted.",
        );
      const logs = parseEventLogs({
        abi: vaultAbi,
        logs: receipt.logs,
        strict: false,
      });
      const delivery = logs.find(
        (log) => log.eventName === "DeliveryAuthorized",
      );
      const policy = logs.find(
        (log) => log.eventName === "DeliveryPolicyEvaluated",
      );
      authorizationId = String(delivery?.args.authorizationId ?? "");
      deliveryNonce = Number(delivery?.args.deliveryNonce ?? 0n);
      policyInputs = String(policy?.args.inputs ?? "0x00");
      policyAllowed = Boolean(policy?.args.allowed);
      if (
        !authorizationId ||
        authorizationId.toLowerCase() !==
          String(job.authorizationId).toLowerCase() ||
        !policyAllowed
      )
        throw new Error(
          "The official TapeOut delivery policy did not return an allowed decision.",
        );
      validateEnvelopeBinding(job.envelope, {
        requestId,
        credentialId: job.credentialId,
        authorizationId,
        destination: job.destination,
        recipientKeyId: registeredKey,
        transcriptHash: details[0],
        deliveryNonce,
      });
      job.transactionHash = receipt.transactionHash;
      job.deliveryNonce = deliveryNonce;
      job.policyInputs = policyInputs;
      job.policyAllowed = policyAllowed;
      await atomicWrite(path, job);
    }

    const policyAddress = await publicClient.readContract({
      address: vaultAddress,
      abi: vaultAbi,
      functionName: "deliveryPolicy",
    });
    const officialProcessor = await publicClient.readContract({
      address: policyAddress,
      abi: policyAbi,
      functionName: "processor",
    });
    const officialCircuitId = await publicClient.readContract({
      address: policyAddress,
      abi: policyAbi,
      functionName: "circuitId",
    });
    const transactionHash = receipt.transactionHash;
    const envelope = {
      ...job.envelope,
      authorizationId,
      reference: authorizationId,
      transactionHash,
      deliveryNonce,
    };
    const storage = await relay(envelope, authorizationId);
    job.status = "delivered";
    job.authorizationId = authorizationId;
    job.updatedAt = new Date().toISOString();
    job.completedAt = new Date().toISOString();
    job.delivery = {
      authorizationId,
      transactionHash,
      deliveryNonce,
      recipientKeyId: job.recipientKeyId,
      gasUsed: receipt.gasUsed.toString(),
      blockNumber: receipt.blockNumber.toString(),
      storage,
      policyInputs,
      policyAllowed: policyAllowed ?? true,
      officialTapeOutProcessor: officialProcessor,
      officialTapeOutCircuitId: officialCircuitId.toString(),
    };
    delete job.lastError;
    delete job.nextAttemptAt;
    await atomicWrite(path, job);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    job.status = paid?.[4]
      ? "queued"
      : job.status === "processing_delivery"
        ? "queued"
        : (job.status ?? "queued");
    job.lastError = message;
    job.nextAttemptAt = new Date(Date.now() + 1500).toISOString();
    job.updatedAt = new Date().toISOString();
    await atomicWrite(path, job);
  }
}

let tickRunning = false;

async function tick() {
  if (tickRunning) return;
  tickRunning = true;
  try {
    await mkdir(queueDirectory, { recursive: true });
    const names = (await readdir(queueDirectory)).filter((name) =>
      /^0x[0-9a-fA-F]{64}\.json$/.test(name),
    );
    await Promise.all(
      names.map((name) => processJob(join(queueDirectory, name))),
    );
  } finally {
    tickRunning = false;
  }
}

console.log(
  JSON.stringify({
    localOnly: true,
    service: "transcripta-local-orchestrator",
    queueDirectory,
    vaultAddress,
    graduate: graduateAccount.address,
  }),
);
await tick();
setInterval(() => void tick(), intervalMs);
