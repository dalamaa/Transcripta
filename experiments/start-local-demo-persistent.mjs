import { spawn } from "node:child_process";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Local-only service launcher. It intentionally does not touch the historical
// relay or orchestration directories created by the original demo launcher.
// Anvil owns the persisted chain state; the other services can be restarted
// independently against the same deployment manifest.
const root = new URL("../", import.meta.url).pathname.replace(/\/$/, "");
const stateRoot = process.env.TRANSCRIPTA_LOCAL_STATE_DIR ?? "/private/tmp/transcripta-local-demo";
const statePath = join(stateRoot, "anvil-state.json");
const manifestPath = join(stateRoot, "deployment.json");
const pidPath = (name) => join(stateRoot, `${name}.pid`);
const logRoot = join(stateRoot, "logs");
const rpcUrl = process.env.LOCAL_ANVIL_RPC_URL ?? "http://127.0.0.1:18546";
const appUrl = process.env.VERIFIGATE_APP_URL ?? "http://127.0.0.1:3100";
const appPort = Number(new URL(appUrl).port || 3100);
const anvilPort = Number(new URL(rpcUrl).port || 18546);
const relayPorts = [18741, 18742];
const mnemonicFile = process.env.TRANSCRIPTA_LOCAL_MNEMONIC_FILE ?? join(stateRoot, "mnemonic");
let localMnemonic = process.env.LOCAL_DEMO_MNEMONIC?.trim();
if (!localMnemonic) {
  try {
    await access(mnemonicFile);
    localMnemonic = (await readFile(mnemonicFile, "utf8")).trim();
  } catch {
    throw new Error(
      `Set LOCAL_DEMO_MNEMONIC or create the private local mnemonic file at ${mnemonicFile}.`,
    );
  }
}
if (!localMnemonic) throw new Error("The local mnemonic cannot be empty.");

await mkdir(stateRoot, { recursive: true, mode: 0o700 });
await mkdir(logRoot, { recursive: true, mode: 0o700 });

async function jsonFile(path) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return undefined;
  }
}

async function writeJson(path, value) {
  await writeFile(path, JSON.stringify(value, null, 2), { encoding: "utf8", mode: 0o600 });
}

function pidIsAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(Number(pid), 0);
    return true;
  } catch {
    return false;
  }
}

async function existingPid(name) {
  const value = await readFile(pidPath(name), "utf8").catch(() => "");
  const pid = Number(value.trim());
  return pidIsAlive(pid) ? pid : undefined;
}

async function rpc(method, params = []) {
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!response.ok) throw new Error(`RPC returned HTTP ${response.status}`);
  return response.json();
}

async function rpcAvailable() {
  try {
    const body = await rpc("eth_chainId");
    return body.result?.toLowerCase() === "0x7a69";
  } catch {
    return false;
  }
}

async function waitForRpc() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (await rpcAvailable()) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Local Anvil did not answer on ${rpcUrl}`);
}

function startDetached(name, command, args, env = {}) {
  const child = spawn(command, args, {
    cwd: root,
    env: { ...process.env, ...env },
    detached: true,
    stdio: "ignore",
  });
  child.unref();
  void writeFile(pidPath(name), String(child.pid), { encoding: "utf8", mode: 0o600 });
  return child.pid;
}

async function ensureAnvil() {
  if (await rpcAvailable()) return { reused: true, pid: await existingPid("anvil") };

  const persisted = await jsonFile(manifestPath);
  const args = [
    "--host", "127.0.0.1",
    "--port", String(anvilPort),
    "--chain-id", "31337",
    "--accounts", "10",
    "--balance", process.env.LOCAL_ANVIL_BALANCE ?? "1000000",
    "--gas-price", process.env.LOCAL_ANVIL_GAS_PRICE ?? "1",
    "--state", statePath,
    "--state-interval", "10",
    "--preserve-historical-states",
    "--max-persisted-states", "20",
  ];
  if (!persisted) {
    args.unshift("--fork-url", process.env.XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com");
  }
  if (localMnemonic) args.push("--mnemonic", localMnemonic);
  const pid = startDetached("anvil", process.env.ANVIL_BIN ?? "anvil", args);
  await waitForRpc();
  return { reused: false, pid };
}

async function runDeployment() {
  const child = spawn(process.execPath, ["frontend/scripts/local-anvil-demo.mjs"], {
    cwd: root,
    env: { ...process.env, LOCAL_ANVIL_RPC_URL: rpcUrl, LOCAL_DEMO_MNEMONIC: localMnemonic },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk; });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  const code = await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
  });
  if (code !== 0) throw new Error(stderr || `Local deployment exited with ${code}`);
  try {
    return JSON.parse(stdout);
  } catch {
    throw new Error(`Could not parse local deployment output: ${stdout}`);
  }
}

async function ensureDeployment() {
  const current = await jsonFile(manifestPath);
  if (current?.credentialVault?.address) {
    const code = await rpc("eth_getCode", [current.credentialVault.address, "latest"]);
    if (code.result && code.result !== "0x") return { deployment: current, reused: true };
  }
  const deployment = await runDeployment();
  await writeJson(manifestPath, {
    ...deployment,
    localOnly: true,
    chainId: 31337,
    rpcUrl,
    statePath,
    createdAt: new Date().toISOString(),
  });
  return { deployment, reused: false };
}

async function relayAvailable(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/objects/__transcripta_health_probe__`);
    return response.status === 404 || response.ok;
  } catch {
    return false;
  }
}

async function ensureRelays() {
  const results = [];
  for (const [index, port] of relayPorts.entries()) {
    const available = await relayAvailable(port);
    const pid = available ? await existingPid(`relay-${index + 1}`) : undefined;
    const nextPid = available
      ? pid
      : startDetached(`relay-${index + 1}`, process.execPath, ["experiments/local-encrypted-store.mjs"], {
          RELAY_PORT: String(port),
          RELAY_STORAGE_DIR: join(stateRoot, `relay-node-${index + 1}`),
        });
    results.push({ port, pid: nextPid, reused: available });
  }
  return results;
}

async function ensureFrontend(deployment) {
  const env = {
    LOCAL_DEMO_MNEMONIC: localMnemonic,
    NEXT_PUBLIC_NETWORK_MODE: "local",
    NEXT_PUBLIC_CHAIN_ID: "31337",
    NEXT_PUBLIC_LOCAL_RPC_URL: rpcUrl,
    NEXT_PUBLIC_CREDENTIAL_VAULT_ADDRESS: deployment.credentialVault.address,
    NEXT_PUBLIC_DEMO_CREDENTIAL_ID: deployment.credentialVault.credentialId,
    NEXT_PUBLIC_DEMO_AUTHORIZATION_ID: deployment.credentialVault.authorizationId,
    NEXT_PUBLIC_VAULT_DEPLOYMENT_BLOCK: deployment.credentialVault.deployBlockNumber,
    NEXT_PUBLIC_DELIVERY_FEE_WEI: deployment.credentialVault.deliveryFeeWei,
    NEXT_PUBLIC_DEMO_RECIPIENT: deployment.credentialVault.recipient,
    NEXT_PUBLIC_TAPEOUT_PROCESSOR: deployment.credentialVault.deliveryPolicy.processor,
    NEXT_PUBLIC_TAPEOUT_CIRCUIT_ID: deployment.credentialVault.deliveryPolicy.circuitId,
    NEXT_PUBLIC_COMPATIBLE_PROCESSOR: deployment.compatibleTapeOut.processorAddress,
    NEXT_PUBLIC_COMPATIBLE_CIRCUIT_ID: deployment.compatibleTapeOut.correctedCircuitId,
    NEXT_PUBLIC_LOCAL_ROLE_ADDRESSES: JSON.stringify({
      registry: deployment.credentialVault.issuer,
      hod: deployment.credentialVault.hodWallet,
      dean: deployment.credentialVault.deanWallet,
      registrar: deployment.credentialVault.registrarWallet,
      graduate: deployment.credentialVault.recipient,
    }),
    VERIFIGATE_RELAY_ENDPOINTS: relayPorts.map((port) => `http://127.0.0.1:${port}`).join(","),
    VERIFIGATE_RELAY_DIR: join(stateRoot, "app-relay"),
    TRANSCRIPTA_ORCHESTRATION_DIR: join(stateRoot, "orchestration"),
    TRANSCRIPTA_PRIVATE_PREVIEW: "1",
  };
  try {
    const response = await fetch(appUrl, { method: "HEAD" });
    if (response.ok || response.status < 500) return { reused: true, pid: await existingPid("frontend") };
  } catch {
    // Start the independent frontend below.
  }
  const pid = startDetached("frontend", process.env.NPM_BIN ?? "npm", ["run", "dev", "--", "--hostname", "127.0.0.1", "--port", String(appPort)], {
    ...env,
  });
  return { reused: false, pid };
}

async function ensureOrchestrator(deployment) {
  const existing = await existingPid("orchestrator");
  if (existing) return { reused: true, pid: existing };
  const pid = startDetached("orchestrator", process.execPath, ["experiments/local-transcripta-orchestrator.mjs"], {
    NEXT_PUBLIC_NETWORK_MODE: "local",
    NEXT_PUBLIC_LOCAL_RPC_URL: rpcUrl,
    LOCAL_DEMO_MNEMONIC: localMnemonic,
    LOCAL_ORCHESTRATOR_VAULT_ADDRESS: deployment.credentialVault.address,
    LOCAL_ORCHESTRATOR_APP_URL: appUrl,
    VERIFIGATE_RELAY_ENDPOINTS: relayPorts.map((port) => `http://127.0.0.1:${port}`).join(","),
    TRANSCRIPTA_ORCHESTRATION_DIR: join(stateRoot, "orchestration"),
  });
  return { reused: false, pid };
}

const chain = await ensureAnvil();
const { deployment, reused: deploymentReused } = await ensureDeployment();
const relays = await ensureRelays();
const frontend = await ensureFrontend(deployment);
const orchestrator = await ensureOrchestrator(deployment);

console.log(JSON.stringify({
  localOnly: true,
  stateRoot,
  statePath,
  manifestPath,
  rpc: rpcUrl,
  app: appUrl,
  deploymentReused,
  services: { chain, relays, frontend, orchestrator },
  credentialVault: deployment.credentialVault.address,
  credentialId: deployment.credentialVault.credentialId,
}, null, 2));
