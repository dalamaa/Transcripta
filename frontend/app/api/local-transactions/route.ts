import { NextResponse } from "next/server";
import { createPublicClient, createWalletClient, http, type Hex } from "viem";
import { mnemonicToAccount } from "viem/accounts";
import { configuredChain, localChain, vaultAbi, type LocalDemoRole } from "../../../lib/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const roleIndexes: Record<LocalDemoRole, number> = {
  registry: 0,
  hod: 1,
  dean: 2,
  registrar: 3,
  graduate: 4,
  receiving: 5,
};
const allowedFunctions = new Set([
  "createCredential",
  "certifyImportedCredential",
  "approve",
  "registerRecipientKey",
  "revokeCredential",
  "requestDelivery",
  "registerPaidRequest",
  "updatePaidRequestDestination",
  "requestDeliveryForPaidRequest",
]);

function isLoopback(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() === "127.0.0.1";
  const host = request.headers.get("host") ?? "";
  return host.startsWith("127.0.0.1:") || host.startsWith("localhost:") || host === "127.0.0.1" || host === "localhost";
}

function serialized(value: unknown) {
  return JSON.parse(JSON.stringify(value, (_, item) => (typeof item === "bigint" ? item.toString() : item)));
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_NETWORK_MODE !== "local" || !isLoopback(request)) {
    return NextResponse.json({ error: "Local transaction signing is disabled here." }, { status: 403 });
  }
  const mnemonic = process.env.LOCAL_DEMO_MNEMONIC;
  const vaultAddress = process.env.NEXT_PUBLIC_CREDENTIAL_VAULT_ADDRESS as `0x${string}` | undefined;
  if (!mnemonic || !vaultAddress) return NextResponse.json({ error: "The private local signer is not configured." }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as {
    functionName?: string;
    args?: readonly unknown[];
    value?: string;
    role?: LocalDemoRole;
  };
  const functionName = body.functionName ?? "";
  const role = body.role ?? "registry";
  if (!allowedFunctions.has(functionName) || !(role in roleIndexes) || !Array.isArray(body.args)) {
    return NextResponse.json({ error: "Unsupported local transaction." }, { status: 400 });
  }

  const account = mnemonicToAccount(mnemonic, { addressIndex: roleIndexes[role] });
  const walletClient = createWalletClient({ account, chain: localChain, transport: http(process.env.NEXT_PUBLIC_LOCAL_RPC_URL ?? "http://127.0.0.1:8545") });
  const publicClient = createPublicClient({ chain: configuredChain, transport: http(process.env.NEXT_PUBLIC_LOCAL_RPC_URL ?? "http://127.0.0.1:8545") });
  try {
    const hash = await walletClient.writeContract({
      address: vaultAddress,
      abi: vaultAbi,
      functionName: functionName as never,
      args: body.args as never,
      ...(body.value === undefined ? {} : { value: BigInt(body.value) }),
    } as never);
    const receipt = await publicClient.waitForTransactionReceipt({ hash: hash as Hex });
    if (receipt.status !== "success") return NextResponse.json({ error: "The local transaction reverted.", hash }, { status: 502 });
    return NextResponse.json({ hash, receipt: serialized(receipt), signer: account.address });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message.split("\n")[0] : "The local transaction failed." }, { status: 502 });
  }
}
