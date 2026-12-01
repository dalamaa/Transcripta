import {
  createPublicClient,
  defineChain,
  encodeFunctionData,
  formatEther,
  http,
} from "viem";

// Phase 4 targeted, read-only ecosystem evidence. This script intentionally
// checks only the published Fab X addresses and the contracts those addresses
// return. It never signs, sends, mints, transfers, approves, burns, or tapes
// out anything.

const TESTNET_RPC = process.env.XLAYER_TESTNET_RPC ?? "https://testrpc.xlayer.tech/terigon";
const MAINNET_RPC = process.env.XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com";
const TESTNET_CHAIN_ID = 1952;
const MAINNET_CHAIN_ID = 196;

const FABX_PROCESSOR = "0x87bfca3494aa228ff589ab9b642143a5e8c8f9a6";
const FABX_TRANSISTORS = "0xbe6f94115d32f3ac3252bc4626573e739beeb714";
// Fab X's on-chain-data page publishes this factory. The About page currently
// publishes a different factory address; both are checked and reported.
const STATS_FACTORY = "0x1f09daefa827f02cbb40967cc91b259763760761";
const ABOUT_FACTORY = "0x82935793a854fA2F2e8A9d2B3F17BbfBf81D6C05";
const ZERO = "0x0000000000000000000000000000000000000000";

const factoryAbi = [
  { type: "function", name: "cpuCount", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "isSealed", stateMutability: "view", inputs: [], outputs: [{ type: "bool" }] },
  { type: "function", name: "deployFee", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "protocolFee", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
];

const processorAbi = [
  { type: "function", name: "transistors", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "transistorsContract", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "factory", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "TAPEOUT_FEE", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "nextId", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
];

const transistorAbi = [
  { type: "function", name: "NAND", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "LATCH", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "mintPrice", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "protocolFee", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "supplyCap", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "minted", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "creator", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "circuits", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "protocolWallet", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "mint", stateMutability: "payable", inputs: [{ type: "uint256" }, { type: "uint256" }], outputs: [] },
];

const circuitAbi = [
  { type: "function", name: "nextId", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "TAPEOUT_FEE", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "tapeout", stateMutability: "payable", inputs: [
    { name: "netlist", type: "bytes" }, { name: "nIn", type: "uint32" }, { name: "nOut", type: "uint32" },
  ], outputs: [{ type: "uint256" }] },
  { type: "function", name: "circuitInfo", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [
    { name: "nIn", type: "uint32" }, { name: "nOut", type: "uint32" },
    { name: "nState", type: "uint32" }, { name: "gateCount", type: "uint32" },
  ] },
  { type: "function", name: "netlist", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "bytes" }] },
  { type: "function", name: "step", stateMutability: "view", inputs: [
    { name: "id", type: "uint256" }, { name: "state", type: "bytes" }, { name: "inputs", type: "bytes" },
  ], outputs: [{ name: "newState", type: "bytes" }, { name: "outputs", type: "bytes" }] },
];

const correctedNetlist = "0x0100000a0100000d0100001200000005000005000000020000020000000800000900000006000006000000030000050000000b00000c000000040000060000000e00000e0000000f00000500000007000007000000110000100000000a00000d000000130000130000001400001200000015000015";

function chainFor(id, rpc) {
  return defineChain({
    id,
    name: id === TESTNET_CHAIN_ID ? "X Layer Testnet" : "X Layer",
    nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
    rpcUrls: { default: { http: [rpc] } },
  });
}

function errorText(error) {
  return error?.shortMessage ?? error?.details ?? error?.message ?? String(error);
}

async function safe(label, operation) {
  try {
    const value = await operation();
    if (typeof value === "bigint") return { label, status: "ok", value: value.toString() };
    return { label, status: "ok", value };
  } catch (error) {
    return { label, status: "error", error: errorText(error) };
  }
}

async function codeRecord(client, label, address, block) {
  try {
    const bytecode = await client.getBytecode({ address, blockNumber: block });
    const bytes = bytecode && bytecode !== "0x" ? (bytecode.length - 2) / 2 : 0;
    return { label, address, status: bytes > 0 ? "deployed" : "no-bytecode", bytecodeBytes: bytes };
  } catch (error) {
    return { label, address, status: "error", error: errorText(error) };
  }
}

async function readFabxMarket() {
  const url = process.env.FABX_MARKET_API ?? "https://api.fabx.tech/v1/market";
  try {
    const response = await fetch(url);
    const payload = await response.json();
    if (!response.ok) return { status: "error", url, httpStatus: response.status, error: JSON.stringify(payload) };
    const asks = Array.isArray(payload.openAsks) ? payload.openAsks : [];
    const targetAsks = asks.filter((ask) =>
      typeof ask.transistors === "string" && ask.transistors.toLowerCase() === FABX_TRANSISTORS.toLowerCase()
      && (ask.tokenId === 0 || ask.tokenId === 1)
      && /^[1-9]\d*$/.test(String(ask.price))
      && /^[1-9]\d*$/.test(String(ask.remaining)));
    const cheapest = (tokenId, quantity) => {
      const candidates = targetAsks
        .filter((ask) => ask.tokenId === tokenId && BigInt(ask.remaining) >= BigInt(quantity))
        .sort((left, right) => BigInt(left.price) < BigInt(right.price) ? -1 : 1);
      const ask = candidates[0];
      if (!ask) return { available: false, tokenId, required: quantity };
      const subtotal = BigInt(ask.price) * BigInt(quantity);
      return {
        available: true,
        askId: ask.id,
        seller: ask.seller,
        tokenId,
        required: quantity,
        remaining: ask.remaining,
        unitPriceWei: ask.price,
        unitPriceOKB: formatEther(BigInt(ask.price)),
        subtotalWei: subtotal.toString(),
        subtotalOKB: formatEther(subtotal),
        buyerFeeAt1PercentWei: (subtotal / 100n).toString(),
        subtotalPlus1PercentWei: (subtotal + subtotal / 100n).toString(),
      };
    };
    const nand = cheapest(0, 15);
    const latch = cheapest(1, 3);
    const purchaseSubtotal = nand.available && latch.available
      ? BigInt(nand.subtotalWei) + BigInt(latch.subtotalWei)
      : null;
    return {
      status: "ok",
      url,
      httpStatus: response.status,
      generatedAt: payload.generatedAt,
      lastBlock: payload.lastBlock,
      marketAddr: payload.marketAddr,
      targetOpenAskCount: targetAsks.length,
      cheapestAskFor15Nand: nand,
      cheapestAskFor3Latch: latch,
      immediateQuantityAvailable: nand.available && latch.available,
      combinedSubtotalWei: purchaseSubtotal?.toString() ?? null,
      combinedSubtotalOKB: purchaseSubtotal === null ? null : formatEther(purchaseSubtotal),
      combinedWalletValueForFabxFillAskWei: purchaseSubtotal?.toString() ?? null,
      combinedWalletValueForFabxFillAskOKB: purchaseSubtotal === null ? null : formatEther(purchaseSubtotal),
      combined1PercentTradeFeesWei: nand.available && latch.available
        ? (BigInt(nand.buyerFeeAt1PercentWei) + BigInt(latch.buyerFeeAt1PercentWei)).toString()
        : null,
      combinedPlus1PercentEachTradeWei: nand.available && latch.available
        ? (BigInt(nand.subtotalWei) + BigInt(nand.subtotalWei) / 100n + BigInt(latch.subtotalWei) + BigInt(latch.subtotalWei) / 100n).toString()
        : null,
      fillMethod: "The public Fab X frontend calls fillAsk(askId, quantity) with msg.value = ask.price * quantity; the 1% trade fee is settled inside that payment rather than added to the displayed wallet value. Confirm the final wallet prompt.",
      note: "This is an indexed read-only quote. An ask can disappear or change before a wallet confirms a purchase; the wallet quote is authoritative.",
    };
  } catch (error) {
    return { status: "error", url, error: errorText(error) };
  }
}

async function inspectNetwork({ name, chainId, rpc }) {
  const chain = chainFor(chainId, rpc);
  const client = createPublicClient({ chain, transport: http(rpc) });
  const block = await client.getBlockNumber();
  const result = {
    network: name,
    rpc,
    chainId: await client.getChainId(),
    block: block.toString(),
    addresses: {},
    reads: [],
    probes: [],
  };

  const published = [
    ["fabxProcessor", FABX_PROCESSOR],
    ["fabxTransistors", FABX_TRANSISTORS],
    ["statsFactory", STATS_FACTORY],
    ["aboutFactory", ABOUT_FACTORY],
  ];
  for (const [label, address] of published) {
    result.addresses[label] = await codeRecord(client, label, address, block);
  }

  const processorCode = result.addresses.fabxProcessor;
  if (processorCode.status === "deployed") {
    result.reads.push(...await Promise.all([
      safe("processor.transistors", () => client.readContract({ address: FABX_PROCESSOR, abi: processorAbi, functionName: "transistors", blockNumber: block })),
      safe("processor.transistorsContract", () => client.readContract({ address: FABX_PROCESSOR, abi: processorAbi, functionName: "transistorsContract", blockNumber: block })),
      safe("processor.factory", () => client.readContract({ address: FABX_PROCESSOR, abi: processorAbi, functionName: "factory", blockNumber: block })),
      safe("processor.TAPEOUT_FEE", () => client.readContract({ address: FABX_PROCESSOR, abi: processorAbi, functionName: "TAPEOUT_FEE", blockNumber: block })),
      safe("processor.nextId", () => client.readContract({ address: FABX_PROCESSOR, abi: processorAbi, functionName: "nextId", blockNumber: block })),
    ]));
  }

  const tokenCode = result.addresses.fabxTransistors;
  if (tokenCode.status === "deployed") {
    result.reads.push(...await Promise.all([
      safe("transistors.NAND", () => client.readContract({ address: FABX_TRANSISTORS, abi: transistorAbi, functionName: "NAND", blockNumber: block })),
      safe("transistors.LATCH", () => client.readContract({ address: FABX_TRANSISTORS, abi: transistorAbi, functionName: "LATCH", blockNumber: block })),
      safe("transistors.mintPrice", () => client.readContract({ address: FABX_TRANSISTORS, abi: transistorAbi, functionName: "mintPrice", blockNumber: block })),
      safe("transistors.protocolFee", () => client.readContract({ address: FABX_TRANSISTORS, abi: transistorAbi, functionName: "protocolFee", blockNumber: block })),
      safe("transistors.supplyCap", () => client.readContract({ address: FABX_TRANSISTORS, abi: transistorAbi, functionName: "supplyCap", blockNumber: block })),
      safe("transistors.minted", () => client.readContract({ address: FABX_TRANSISTORS, abi: transistorAbi, functionName: "minted", blockNumber: block })),
      safe("transistors.creator", () => client.readContract({ address: FABX_TRANSISTORS, abi: transistorAbi, functionName: "creator", blockNumber: block })),
      safe("transistors.circuits", () => client.readContract({ address: FABX_TRANSISTORS, abi: transistorAbi, functionName: "circuits", blockNumber: block })),
      safe("transistors.protocolWallet", () => client.readContract({ address: FABX_TRANSISTORS, abi: transistorAbi, functionName: "protocolWallet", blockNumber: block })),
    ]));
  }

  const creator = result.reads.find((entry) => entry.label === "transistors.creator" && entry.status === "ok")?.value;
  if (typeof creator === "string") {
    result.reads.push(...await Promise.all([
      safe("transistors.balanceOf(creator,NAND)", () => client.readContract({ address: FABX_TRANSISTORS, abi: transistorAbi, functionName: "balanceOf", args: [creator, 0n], blockNumber: block })),
      safe("transistors.balanceOf(creator,LATCH)", () => client.readContract({ address: FABX_TRANSISTORS, abi: transistorAbi, functionName: "balanceOf", args: [creator, 1n], blockNumber: block })),
    ]));
  }

  const circuitAddress = result.reads.find((entry) => entry.label === "transistors.circuits" && entry.status === "ok")?.value;
  if (typeof circuitAddress === "string") {
    result.addresses.returnedCircuit = await codeRecord(client, "returnedCircuit", circuitAddress, block);
    if (result.addresses.returnedCircuit.status === "deployed") {
      result.reads.push(...await Promise.all([
        safe("circuits.nextId", () => client.readContract({ address: circuitAddress, abi: circuitAbi, functionName: "nextId", blockNumber: block })),
        safe("circuits.TAPEOUT_FEE", () => client.readContract({ address: circuitAddress, abi: circuitAbi, functionName: "TAPEOUT_FEE", blockNumber: block })),
      ]));
      // ID 1 is a single bounded metadata check, not an exhaustive scan.
      result.reads.push(await safe("circuits.circuitInfo(1)", () => client.readContract({ address: circuitAddress, abi: circuitAbi, functionName: "circuitInfo", args: [1n], blockNumber: block })));
    }
  }

  const statsFactoryCode = result.addresses.statsFactory;
  if (statsFactoryCode.status === "deployed") {
    result.reads.push(...await Promise.all([
      safe("statsFactory.cpuCount", () => client.readContract({ address: STATS_FACTORY, abi: factoryAbi, functionName: "cpuCount", blockNumber: block })),
      safe("statsFactory.deployFee", () => client.readContract({ address: STATS_FACTORY, abi: factoryAbi, functionName: "deployFee", blockNumber: block })),
      safe("statsFactory.protocolFee", () => client.readContract({ address: STATS_FACTORY, abi: factoryAbi, functionName: "protocolFee", blockNumber: block })),
      safe("statsFactory.isSealed", () => client.readContract({ address: STATS_FACTORY, abi: factoryAbi, functionName: "isSealed", blockNumber: block })),
    ]));
  }

  // This is an eth_call only. It deliberately uses the zero address and the
  // corrected netlist, so any revert proves only the current gate/permission
  // checks; it never changes state and cannot establish a paid deployment.
  if (typeof circuitAddress === "string" && result.addresses.returnedCircuit.status === "deployed") {
    const fee = result.reads.find((entry) => entry.label === "circuits.TAPEOUT_FEE" && entry.status === "ok")?.value;
    if (typeof fee === "string") {
      result.probes.push(await safe("eth_call circuits.tapeout(corrected-netlist) from zero", () => client.call({
        account: ZERO,
        to: circuitAddress,
        data: encodeFunctionData({ abi: circuitAbi, functionName: "tapeout", args: [correctedNetlist, 3, 1] }),
        value: BigInt(fee),
        blockNumber: block,
      })));
    }
  }

  const mintPrice = result.reads.find((entry) => entry.label === "transistors.mintPrice" && entry.status === "ok")?.value;
  const protocolFee = result.reads.find((entry) => entry.label === "transistors.protocolFee" && entry.status === "ok")?.value;
  const minted = result.reads.find((entry) => entry.label === "transistors.minted" && entry.status === "ok")?.value;
  const cap = result.reads.find((entry) => entry.label === "transistors.supplyCap" && entry.status === "ok")?.value;
  if (typeof mintPrice === "string" && typeof protocolFee === "string") {
    const nandTotal = 15n * BigInt(mintPrice) + BigInt(protocolFee);
    const latchTotal = 3n * BigInt(mintPrice) + BigInt(protocolFee);
    result.pricing = {
      formula: "quantity * mintPrice + one protocolFee per mint call",
      nand15Wei: nandTotal.toString(),
      nand15OKB: formatEther(nandTotal),
      latch3Wei: latchTotal.toString(),
      latch3OKB: formatEther(latchTotal),
      combinedWei: (nandTotal + latchTotal).toString(),
      combinedOKB: formatEther(nandTotal + latchTotal),
      supplyRemaining: typeof minted === "string" && typeof cap === "string" ? (BigInt(cap) - BigInt(minted)).toString() : "unknown",
      enoughFor15Nand3LatchBySupply: typeof minted === "string" && typeof cap === "string" ? BigInt(cap) - BigInt(minted) >= 18n : "unknown",
    };
  }
  result.marketplaceEvidence = {
    status: "not-on-chain-verified-by-this-script",
    note: "Fab X's public market page is a UI surface; this script does not reverse-engineer or call undocumented quote APIs. Review a displayed listing and wallet quote before any purchase.",
  };
  result.customCircuitEvidence = {
    correctedNetlistBytes: (correctedNetlist.length - 2) / 2,
    requiredNand: 15,
    requiredLatch: 3,
    tapeoutMethodPresence: result.reads.some((entry) => entry.label === "circuits.TAPEOUT_FEE" && entry.status === "ok"),
    supportConclusion: "not proven unless a real tapeout is accepted and the returned circuit passes the 64-case proof; this run does not submit one",
  };
  return result;
}

const main = async () => {
  const [testnet, mainnet] = await Promise.all([
    inspectNetwork({ name: "testnet", chainId: TESTNET_CHAIN_ID, rpc: TESTNET_RPC }),
    inspectNetwork({ name: "mainnet", chainId: MAINNET_CHAIN_ID, rpc: MAINNET_RPC }),
  ]);
  mainnet.marketplaceEvidence = await readFabxMarket();
  if (mainnet.marketplaceEvidence.status === "ok") {
    const marketClient = createPublicClient({
      chain: chainFor(MAINNET_CHAIN_ID, MAINNET_RPC),
      transport: http(MAINNET_RPC),
    });
    mainnet.addresses.fabxMarketplace = await codeRecord(
      marketClient,
      "fabxMarketplace",
      mainnet.marketplaceEvidence.marketAddr,
      BigInt(mainnet.block),
    );
  }
  console.log(JSON.stringify({
    evidence: "phase4-targeted-live-read-only-xlayer-ecosystem",
    scope: [FABX_PROCESSOR, FABX_TRANSISTORS, STATS_FACTORY, ABOUT_FACTORY],
    networks: { testnet, mainnet },
  }, null, 2));
};

main().catch((error) => {
  console.error(errorText(error));
  process.exitCode = 1;
});
