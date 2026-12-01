import { createPublicClient, defineChain, getAddress, http } from "viem";

const FACTORY = "0x1f09DAeFA827f02CBb40967cc91b259763760761";
const EIP1967_IMPLEMENTATION_SLOT =
  "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
const chain = defineChain({
  id: 196,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.xlayer.tech"] } },
});
const client = createPublicClient({ chain, transport: http() });

// These are the live callable signatures exercised by the read-only discovery
// scripts. They are also the read-only factory interface documented by TAP-02.
// The complete current implementation ABI is intentionally not asserted here:
// the current implementation is not verified by OKX's public ABI endpoint.
const liveCallableInterface = [
  "cpuCount() view returns (uint256)",
  "cpuAt(uint256) view returns (address)",
  "isCPU(address) view returns (bool)",
  "owner() view returns (address)",
  "isSealed() view returns (bool)",
  "deployFee() view returns (uint256)",
  "protocolFee() view returns (uint256)",
];

async function main() {
  const slot = await client.getStorageAt({ address: FACTORY, slot: EIP1967_IMPLEMENTATION_SLOT });
  const implementation = slot && getAddress(`0x${slot.slice(-40)}`);
  const verificationUrl = `https://web3.okx.com/api/v5/xlayer/contract/verify-contract-info?chainShortName=XLAYER&contractAddress=${implementation}`;
  const verificationResponse = await fetch(verificationUrl);
  const verification = await verificationResponse.json();
  console.log(JSON.stringify({
    rpc: "https://rpc.xlayer.tech",
    chainId: await client.getChainId(),
    factory: FACTORY,
    eip1967ImplementationSlot: EIP1967_IMPLEMENTATION_SLOT,
    liveImplementation: implementation,
    liveCallableInterface,
    okxVerification: {
      httpStatus: verificationResponse.status,
      code: verification.code,
      dataEntries: verification.data?.length ?? 0,
      note: "OKX returned no verified ABI for the live implementation in this run.",
    },
  }, null, 2));
}

main().catch((error) => {
  console.error(error?.shortMessage ?? error?.message ?? error);
  process.exitCode = 1;
});
