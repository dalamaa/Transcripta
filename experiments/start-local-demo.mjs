import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const root = new URL("../", import.meta.url).pathname.replace(/\/$/, "");
const anvilPort = Number(process.env.ANVIL_PORT ?? (new URL(process.env.LOCAL_ANVIL_RPC_URL ?? "http://127.0.0.1:8545").port || 8545));
const rpcUrl = process.env.LOCAL_ANVIL_RPC_URL ?? `http://127.0.0.1:${anvilPort}`;
const appPort = Number(process.env.APP_PORT ?? (new URL(process.env.VERIFIGATE_APP_URL ?? "http://127.0.0.1:3000").port || 3000));
const appUrl = process.env.VERIFIGATE_APP_URL ?? `http://127.0.0.1:${appPort}`;
const anvilBin = process.env.ANVIL_BIN ?? "anvil";
const npmBin = process.env.NPM_BIN ?? "npm";
const localAnvilBalance = process.env.LOCAL_ANVIL_BALANCE ?? "1000000";
const localAnvilGasPrice = process.env.LOCAL_ANVIL_GAS_PRICE ?? "1";
const children = [];
const relayEndpoints = process.env.VERIFIGATE_RELAY_ENDPOINTS ?? "http://127.0.0.1:18741,http://127.0.0.1:18742";
const localMnemonic = process.env.LOCAL_DEMO_MNEMONIC;
if (!localMnemonic) throw new Error("LOCAL_DEMO_MNEMONIC must be set outside the repository for local accounts.");

function start(command, args, options) {
  const child = spawn(command, args, { stdio: "inherit", ...options });
  children.push(child);
  return child;
}

async function waitForRpc() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }) });
      if (response.ok) return;
    } catch {}
    await delay(250);
  }
  throw new Error(`Anvil did not answer at ${rpcUrl}`);
}

async function runDemoDeployment() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["frontend/scripts/local-anvil-demo.mjs"], { cwd: root, env: { ...process.env, LOCAL_ANVIL_RPC_URL: rpcUrl }, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) return reject(new Error(stderr || `Demo deployment exited with ${code}`));
      try { resolve(JSON.parse(stdout)); } catch { reject(new Error(`Could not parse local deployment output: ${stdout}`)); }
    });
  });
}

const anvil = start(anvilBin, ["--fork-url", process.env.XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com", "--chain-id", "31337", "--host", "127.0.0.1", "--port", String(anvilPort), "--accounts", "10", "--balance", localAnvilBalance, "--gas-price", localAnvilGasPrice, "--mnemonic", localMnemonic], { cwd: root, stdio: ["ignore", "ignore", "ignore"] });
anvil.on("exit", (code) => { if (code && code !== 0) process.exitCode = code; });
await waitForRpc();
const deployment = await runDemoDeployment();
const vault = deployment.credentialVault;
for (const [index, port] of [18741, 18742].entries()) {
  start(process.execPath, ["experiments/local-encrypted-store.mjs"], {
    cwd: root,
    env: { ...process.env, RELAY_PORT: String(port), RELAY_STORAGE_DIR: `/private/tmp/verifigate-relay-node-${index + 1}` },
  });
}
const frontendEnv = {
  ...process.env,
  LOCAL_DEMO_MNEMONIC: localMnemonic,
  NEXT_PUBLIC_NETWORK_MODE: "local",
  NEXT_PUBLIC_CHAIN_ID: "31337",
  NEXT_PUBLIC_LOCAL_RPC_URL: rpcUrl,
  NEXT_PUBLIC_CREDENTIAL_VAULT_ADDRESS: vault.address,
  NEXT_PUBLIC_DEMO_CREDENTIAL_ID: vault.credentialId,
  NEXT_PUBLIC_DEMO_AUTHORIZATION_ID: vault.authorizationId,
  NEXT_PUBLIC_VAULT_DEPLOYMENT_BLOCK: vault.deployBlockNumber,
  NEXT_PUBLIC_DELIVERY_FEE_WEI: vault.deliveryFeeWei,
  NEXT_PUBLIC_DEMO_RECIPIENT: vault.recipient,
  NEXT_PUBLIC_TAPEOUT_PROCESSOR: vault.deliveryPolicy.processor,
  NEXT_PUBLIC_TAPEOUT_CIRCUIT_ID: vault.deliveryPolicy.circuitId,
  NEXT_PUBLIC_COMPATIBLE_PROCESSOR: deployment.compatibleTapeOut.processorAddress,
  NEXT_PUBLIC_COMPATIBLE_CIRCUIT_ID: deployment.compatibleTapeOut.correctedCircuitId,
  NEXT_PUBLIC_LOCAL_ROLE_ADDRESSES: JSON.stringify({
    registry: vault.issuer,
    hod: vault.hodWallet,
    dean: vault.deanWallet,
    registrar: vault.registrarWallet,
    graduate: vault.recipient,
  }),
  VERIFIGATE_RELAY_ENDPOINTS: relayEndpoints,
  TRANSCRIPTA_ORCHESTRATION_DIR: process.env.TRANSCRIPTA_ORCHESTRATION_DIR ?? `/private/tmp/transcripta-local-orchestration-${vault.address.toLowerCase()}`,
};
const next = start(npmBin, ["run", "dev", "--", "--hostname", "127.0.0.1", "--port", String(appPort)], { cwd: `${root}/frontend`, env: frontendEnv });
next.on("exit", (code) => { if (code && code !== 0) process.exitCode = code; });
start(process.execPath, ["experiments/local-transcripta-orchestrator.mjs"], {
  cwd: root,
  env: {
    ...frontendEnv,
    LOCAL_ORCHESTRATOR_VAULT_ADDRESS: vault.address,
    LOCAL_ORCHESTRATOR_APP_URL: appUrl,
  },
});
console.log(JSON.stringify({ app: appUrl, rpc: rpcUrl, chainId: 31337, credentialVault: vault.address, compatibleProcessor: deployment.compatibleTapeOut.processorAddress, compatibleCircuitId: deployment.compatibleTapeOut.correctedCircuitId, credentialId: vault.credentialId }, null, 2));

const shutdown = () => { for (const child of children) child.kill("SIGTERM"); };
process.on("SIGINT", () => { shutdown(); process.exit(0); });
process.on("SIGTERM", () => { shutdown(); process.exit(0); });
