import type { Address, Hex } from "viem";

export type DeploymentMode = "local" | "public";

const zeroAddress = "0x0000000000000000000000000000000000000000";
const zeroHash = `0x${"0".repeat(64)}`;

function optionalAddress(value?: string): Address | undefined {
  return value && /^0x[0-9a-fA-F]{40}$/.test(value) && value.toLowerCase() !== zeroAddress ? value as Address : undefined;
}

function optionalHash(value?: string): Hex | undefined {
  return value && /^0x[0-9a-fA-F]{64}$/.test(value) && value.toLowerCase() !== zeroHash ? value as Hex : undefined;
}

function configuredBigInt(value: string | undefined, fallback: bigint) {
  try {
    return value === undefined ? fallback : BigInt(value);
  } catch {
    return fallback;
  }
}

const mode: DeploymentMode = process.env.NEXT_PUBLIC_NETWORK_MODE === "mainnet" ? "public" : "local";
const chainId = mode === "public" ? 196 : 31337;
const rpcUrl = mode === "public"
  ? process.env.NEXT_PUBLIC_XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com"
  : process.env.NEXT_PUBLIC_LOCAL_RPC_URL ?? "http://127.0.0.1:8545";
const explorerBase = mode === "public"
  ? process.env.NEXT_PUBLIC_XLAYER_EXPLORER_BASE ?? "https://www.oklink.com/xlayer"
  : "";

export const deployment = {
  mode,
  submissionPreview: mode === "public" && process.env.NEXT_PUBLIC_SUBMISSION_PREVIEW === "1",
  chainId,
  networkName: mode === "public" ? "X Layer" : "Local demonstration",
  rpcUrl,
  explorerBase,
  vaultAddress: optionalAddress(process.env.NEXT_PUBLIC_CREDENTIAL_VAULT_ADDRESS),
  officialTapeOutProcessor: optionalAddress(process.env.NEXT_PUBLIC_TAPEOUT_PROCESSOR),
  officialTapeOutCircuitId: configuredBigInt(process.env.NEXT_PUBLIC_TAPEOUT_CIRCUIT_ID, 47n),
  compatibleProcessor: optionalAddress(process.env.NEXT_PUBLIC_COMPATIBLE_PROCESSOR),
  compatibleCircuitId: configuredBigInt(process.env.NEXT_PUBLIC_COMPATIBLE_CIRCUIT_ID, 0n),
  historyFromBlock: configuredBigInt(process.env.NEXT_PUBLIC_VAULT_DEPLOYMENT_BLOCK, 0n),
  demoCredentialId: optionalHash(process.env.NEXT_PUBLIC_DEMO_CREDENTIAL_ID),
  demoRecipient: optionalAddress(process.env.NEXT_PUBLIC_DEMO_RECIPIENT),
  deliveryFee: configuredBigInt(process.env.NEXT_PUBLIC_DELIVERY_FEE_WEI, 100000000000000n),
} as const;

export function explorerTransactionUrl(hash: string) {
  return deployment.explorerBase ? `${deployment.explorerBase}/tx/${hash}` : undefined;
}

export function explorerAddressUrl(address: string) {
  return deployment.explorerBase ? `${deployment.explorerBase}/address/${address}` : undefined;
}

export function isConfiguredAddress(value?: string): value is Address {
  return Boolean(optionalAddress(value));
}
