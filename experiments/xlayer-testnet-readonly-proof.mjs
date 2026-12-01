import { createPublicClient, defineChain, http } from "viem";

// Targeted testnet deployment check. It performs only chain ID and bytecode reads.
// It does not use a wallet, faucet, marketplace, or transaction endpoint.

const RPC = process.env.XLAYER_TESTNET_RPC ?? "https://testrpc.xlayer.tech/terigon";
const chain = defineChain({
  id: 1952,
  name: "X Layer Testnet",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});
const client = createPublicClient({ chain, transport: http(RPC) });
const addresses = {
  tapeOutFactory: "0x1f09daefa827f02cbb40967cc91b259763760761",
  containerOpener: "0x536add8f30f03b69f6fbf29d425a816a0dc50106",
  siteRegistry: "0xd6efb7adcc9c83dc4924ad56f6a8e4e969b9adb6",
  domainBinding: "0x68809fd2fb343aa57d0aeb7f33defe477c9666f9",
  dewebHub: "0xe61a9c7213a6aa616c246a2b569e555b417b25ee",
  knownMainnetProcessor: "0x69F663931209096037474d7C20402232E5C762cA",
  knownMainnetTransistors: "0x3FA393d3081AcCff9E7989619B688235F6d3EE3F",
  publishedFabXProcessor: "0x87bfca3494aa228ff589ab9b642143a5e8c8f9a6",
  publishedFabXTransistors: "0xbe6f94115d32f3ac3252bc4626573e739beeb714",
  mainnetFactoryImplementation: "0x336e9F0F4c3fEe7C8c803377e4DEA00293f4ae2a",
  mainnetTransistorBeacon: "0x1059Ad62cAbB6a6925bb65aA617300556c60A51B",
  mainnetCircuitBeacon: "0xf70d1ed4f62CF3780157B0b421b7E2F45bD0991C",
};

function errorText(error) {
  return error?.shortMessage ?? error?.details ?? error?.message ?? String(error);
}

async function main() {
  const result = { evidence: "live-read-only-xlayer-testnet-deployment-proof", rpc: RPC, reads: [] };
  try {
    result.chainId = await client.getChainId();
    result.block = (await client.getBlockNumber()).toString();
  } catch (error) {
    result.rpcError = errorText(error);
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = 1;
    return;
  }
  for (const [label, address] of Object.entries(addresses)) {
    try {
      const bytecode = await client.getBytecode({ address });
      result.reads.push({ label, address, deployed: Boolean(bytecode && bytecode !== "0x"), bytecodeBytes: bytecode ? Math.max(0, (bytecode.length - 2) / 2) : 0 });
    } catch (error) {
      result.reads.push({ label, address, status: "error", error: errorText(error) });
    }
  }
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error?.stack ?? error);
  process.exitCode = 1;
});
