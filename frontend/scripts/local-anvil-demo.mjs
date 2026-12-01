import { readFile } from "node:fs/promises";
import {
  createPublicClient,
  createWalletClient,
  http,
  keccak256,
  parseEventLogs,
  stringToHex,
} from "viem";
import { mnemonicToAccount } from "viem/accounts";

const RPC_URL = process.env.LOCAL_ANVIL_RPC_URL ?? "http://127.0.0.1:8545";
const SOURCE_PROCESSOR = "0x69F663931209096037474d7C20402232E5C762cA";
const SOURCE_CIRCUIT_ID = 47n;
const SOURCE_LATCH_PROCESSOR = "0x839bdD6fa7A66416A609A735e11DE5411B98574e";
const SOURCE_LATCH_CIRCUIT_ID = 4n;
// The delivery payment is application revenue, not deployment gas. Keep the
// local demonstration nonzero while making it small enough to separate the
// two costs in public-deployment estimates.
const DELIVERY_FEE = BigInt(process.env.DEMO_DELIVERY_FEE_WEI ?? "100000000000000");

const localFork = {
  id: 31337,
  name: "X Layer mainnet fork (Anvil)",
  nativeCurrency: { name: "Fork OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
};

const ANVIL_MNEMONIC = process.env.LOCAL_DEMO_MNEMONIC;
if (!ANVIL_MNEMONIC) throw new Error("LOCAL_DEMO_MNEMONIC must be set outside the repository for local accounts.");
// Anvil is started with the same throwaway mnemonic supplied outside the
// repository. It is never committed or used by public browser mode.
const accounts = Array.from({ length: 5 }, (_, addressIndex) =>
  mnemonicToAccount(ANVIL_MNEMONIC, { addressIndex })
);

const sourceCombinationalAbi = [
  {
    type: "function",
    name: "eval",
    stateMutability: "view",
    inputs: [
      { name: "circuitId", type: "uint256" },
      { name: "inputs", type: "bytes" },
    ],
    outputs: [{ name: "outputs", type: "bytes" }],
  },
];

const sourceSequentialAbi = [
  {
    type: "function",
    name: "step",
    stateMutability: "view",
    inputs: [
      { name: "circuitId", type: "uint256" },
      { name: "state", type: "bytes" },
      { name: "inputs", type: "bytes" },
    ],
    outputs: [
      { name: "newState", type: "bytes" },
      { name: "outputs", type: "bytes" },
    ],
  },
];

const correctedNetlist =
  "0x0100000a0100000d0100001200000005000005000000020000020000000800000900000006000006000000030000050000000b00000c000000040000060000000e00000e0000000f00000500000007000007000000110000100000000a00000d000000130000130000001400001200000015000015";

async function artifact(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

async function main() {
  const publicClient = createPublicClient({ chain: localFork, transport: http(RPC_URL) });
  const deployer = accounts[0];
  const walletClients = accounts.map((account) =>
    createWalletClient({ account, chain: localFork, transport: http(RPC_URL) })
  );

  const chainId = await publicClient.getChainId();
  if (chainId !== 31337) throw new Error(`expected local Anvil chain 31337, got ${chainId}`);

  const sourceCode = await publicClient.getBytecode({ address: SOURCE_PROCESSOR });
  const latchSourceCode = await publicClient.getBytecode({ address: SOURCE_LATCH_PROCESSOR });
  if (!sourceCode || sourceCode === "0x") throw new Error("fork has no bytecode at the existing NAND processor");
  if (!latchSourceCode || latchSourceCode === "0x") throw new Error("fork has no bytecode at the existing LATCH sample processor");

  const sourceOutput = await publicClient.readContract({
    address: SOURCE_PROCESSOR,
    abi: sourceCombinationalAbi,
    functionName: "eval",
    args: [SOURCE_CIRCUIT_ID, "0x03"],
  });
  const sourceStep = await publicClient.readContract({
    address: SOURCE_LATCH_PROCESSOR,
    abi: sourceSequentialAbi,
    functionName: "step",
    args: [SOURCE_LATCH_CIRCUIT_ID, "0x00", "0x"],
  });

  const compatibleFactoryArtifact = await artifact("out/TapeOutCompatibleProcessor.sol/TapeOutCompatibleFactory.json");
  const compatibleProcessorArtifact = await artifact("out/TapeOutCompatibleProcessor.sol/TapeOutCompatibleProcessor.json");
  const vaultArtifact = await artifact("out/CredentialVault.sol/CredentialVault.json");
  const deliveryPolicyArtifact = await artifact("out/VerifiGateTapeOutAdapter.sol/VerifiGateTapeOutAdapter.json");

  async function deploy(walletClient, artifactData, args) {
    const hash = await walletClient.deployContract({
      abi: artifactData.abi,
      bytecode: artifactData.bytecode.object,
      args,
    });
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success" || !receipt.contractAddress) {
      throw new Error(`deployment failed: ${hash}`);
    }
    return { hash, address: receipt.contractAddress, receipt };
  }

  async function write(walletClient, address, abi, functionName, args = [], value) {
    const hash = await walletClient.writeContract({
      address,
      abi,
      functionName,
      args,
      ...(value === undefined ? {} : { value }),
    });
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new Error(`transaction failed: ${hash}`);
    return { hash, receipt };
  }

  const compatibleFactory = await deploy(walletClients[0], compatibleFactoryArtifact, []);
  const processorCreation = await write(
    walletClients[0],
    compatibleFactory.address,
    compatibleFactoryArtifact.abi,
    "createProcessor",
    ["VerifiGate compatible", "VGCPU", "TAP-02 development processor", 0n]
  );
  const processorCount = await publicClient.readContract({
    address: compatibleFactory.address,
    abi: compatibleFactoryArtifact.abi,
    functionName: "cpuCount",
  });
  const compatibleProcessor = await publicClient.readContract({
    address: compatibleFactory.address,
    abi: compatibleFactoryArtifact.abi,
    functionName: "cpuAt",
    args: [processorCount - 1n],
  });
  const nextCircuitBefore = await publicClient.readContract({
    address: compatibleProcessor,
    abi: compatibleProcessorArtifact.abi,
    functionName: "nextId",
  });
  const tapedOut = await write(
    walletClients[0],
    compatibleProcessor,
    compatibleProcessorArtifact.abi,
    "tapeout",
    [correctedNetlist, 3, 1],
    0n
  );
  const nextCircuitAfter = await publicClient.readContract({
    address: compatibleProcessor,
    abi: compatibleProcessorArtifact.abi,
    functionName: "nextId",
  });
  if (nextCircuitAfter !== nextCircuitBefore + 1n) throw new Error("compatible circuit registration did not advance nextId");
  const baseCircuitId = nextCircuitAfter - 1n;
  const reusableRef = `0x02${compatibleProcessor.slice(2).padStart(40, "0")}${baseCircuitId.toString(16).padStart(16, "0")}0301${[2, 3, 4].map((pin) => pin.toString(16).padStart(6, "0")).join("")}`;
  const reusableTapeout = await write(
    walletClients[0],
    compatibleProcessor,
    compatibleProcessorArtifact.abi,
    "tapeout",
    [reusableRef, 3, 1],
    0n
  );
  const nextCircuitAfterRef = await publicClient.readContract({
    address: compatibleProcessor,
    abi: compatibleProcessorArtifact.abi,
    functionName: "nextId",
  });
  const localCircuitId = nextCircuitAfterRef - 1n;
  const localCircuitInfo = await publicClient.readContract({
    address: compatibleProcessor,
    abi: compatibleProcessorArtifact.abi,
    functionName: "circuitInfo",
    args: [localCircuitId],
  });

  const localTransitionChecks = [];
  for (const [state, input] of [["0x00", "0x01"], ["0x01", "0x02"], ["0x03", "0x04"]]) {
    const result = await publicClient.readContract({
      address: compatibleProcessor,
      abi: compatibleProcessorArtifact.abi,
      functionName: "step",
      args: [localCircuitId, state, input],
    });
    localTransitionChecks.push({ state, input, newState: result[0], output: result[1] });
  }

  const vault = await deploy(walletClients[0], vaultArtifact, [
    compatibleProcessor,
    localCircuitId,
    accounts[1].address,
    accounts[2].address,
    accounts[3].address,
    DELIVERY_FEE,
  ]);
  const deliveryPolicy = await deploy(walletClients[0], deliveryPolicyArtifact, [
    SOURCE_PROCESSOR,
    SOURCE_CIRCUIT_ID,
    vault.address,
  ]);
  const configuredPolicy = await write(
    walletClients[0],
    vault.address,
    vaultArtifact.abi,
    "setDeliveryPolicy",
    [deliveryPolicy.address]
  );

  const credentialId = keccak256(stringToHex("verifigate-local-fictional-credential-v1"));
  const transcriptHash = keccak256(stringToHex("verifigate-local-fictional-transcript-v1"));
  const destination = keccak256(stringToHex("fictional-recipient-destination-v1"));
  const recipientKeyId = keccak256(stringToHex("verifigate-local-demo-recipient-key-v1"));

  const created = await write(walletClients[0], vault.address, vaultArtifact.abi, "createCredential", [
    credentialId,
    accounts[4].address,
    transcriptHash,
  ]);
  const stateAfterCreate = await publicClient.readContract({
    address: vault.address,
    abi: vaultArtifact.abi,
    functionName: "credentialState",
    args: [credentialId],
  });

  const approvals = [];
  for (const [role, index] of [["HOD", 1], ["Dean", 2], ["Registrar", 3]]) {
    const approval = await write(walletClients[index], vault.address, vaultArtifact.abi, "approve", [credentialId]);
    const state = await publicClient.readContract({
      address: vault.address,
      abi: vaultArtifact.abi,
      functionName: "credentialState",
      args: [credentialId],
    });
    approvals.push({ role, txHash: approval.hash, gasUsed: approval.receipt.gasUsed.toString(), state: state[0], version: state[1].toString(), approved: state[0] === "0x07" });
  }

  const approvedState = await publicClient.readContract({
    address: vault.address,
    abi: vaultArtifact.abi,
    functionName: "credentialState",
    args: [credentialId],
  });
  const registeredKey = await write(walletClients[4], vault.address, vaultArtifact.abi, "registerRecipientKey", [credentialId, recipientKeyId]);

  const delivery = await write(
    walletClients[4],
    vault.address,
    vaultArtifact.abi,
    "requestDelivery",
    [credentialId, destination, approvedState[1], recipientKeyId],
    DELIVERY_FEE
  );
  const deliveryLogs = parseEventLogs({ abi: vaultArtifact.abi, logs: delivery.receipt.logs, eventName: "DeliveryAuthorized" });
  const deliveryArgs = deliveryLogs[0]?.args;
  if (!deliveryArgs?.authorizationId) throw new Error("DeliveryAuthorized event was not emitted");

  const finalState = await publicClient.readContract({
    address: vault.address,
    abi: vaultArtifact.abi,
    functionName: "credentialState",
    args: [credentialId],
  });
  const finalDetails = await publicClient.readContract({
    address: vault.address,
    abi: vaultArtifact.abi,
    functionName: "credentialDetails",
    args: [credentialId],
  });

  console.log(JSON.stringify({
    localOnly: true,
    forkRpc: RPC_URL,
    chainId,
    sourceProcessor: { address: SOURCE_PROCESSOR, circuitId: SOURCE_CIRCUIT_ID.toString(), bytecodeBytes: (sourceCode.length - 2) / 2, eval03: sourceOutput },
    sourceLatchSample: { address: SOURCE_LATCH_PROCESSOR, circuitId: SOURCE_LATCH_CIRCUIT_ID.toString(), bytecodeBytes: (latchSourceCode.length - 2) / 2, step000: sourceStep },
    compatibleTapeOut: {
      factoryAddress: compatibleFactory.address,
      factoryDeployTxHash: compatibleFactory.hash,
      factoryDeployGasUsed: compatibleFactory.receipt.gasUsed.toString(),
      processorAddress: compatibleProcessor,
      processorCreationTxHash: processorCreation.hash,
      processorCreationGasUsed: processorCreation.receipt.gasUsed.toString(),
      tapeoutTxHash: tapedOut.hash,
      tapeoutGasUsed: tapedOut.receipt.gasUsed.toString(),
      registrationMethod: "tapeout",
      sourceProcessorReference: SOURCE_PROCESSOR,
      sourceCircuitId: SOURCE_CIRCUIT_ID.toString(),
      correctedCircuitId: localCircuitId.toString(),
      baseCircuitId: baseCircuitId.toString(),
      reusableRefTapeoutTxHash: reusableTapeout.hash,
      reusableRefTapeoutGasUsed: reusableTapeout.receipt.gasUsed.toString(),
      correctedNetlistBytes: (correctedNetlist.length - 2) / 2,
      circuitInfo: localCircuitInfo.map((value) => value.toString()),
      transitionChecks: localTransitionChecks,
    },
    credentialVault: {
      address: vault.address,
      deployTxHash: vault.hash,
      deployGasUsed: vault.receipt.gasUsed.toString(),
      deployBlockNumber: vault.receipt.blockNumber.toString(),
      deliveryPolicy: {
        address: deliveryPolicy.address,
        deployTxHash: deliveryPolicy.hash,
        deployGasUsed: deliveryPolicy.receipt.gasUsed.toString(),
        configureTxHash: configuredPolicy.hash,
        configureGasUsed: configuredPolicy.receipt.gasUsed.toString(),
        processor: SOURCE_PROCESSOR,
        circuitId: SOURCE_CIRCUIT_ID.toString(),
        composition: "F(F(A,B,0,0), F(C,D,0,0), 0, 0)",
        enforcedInput: "fact-derived per request (successful demo: 0x0f)",
        policyInputSource: "CredentialVault.previewDeliveryPolicyInputs",
        recipientKeyId,
        recipientKeyRegistrationTxHash: registeredKey.hash,
      },
      deliveryFeeWei: DELIVERY_FEE.toString(),
      issuer: deployer.address,
      hodWallet: accounts[1].address,
      deanWallet: accounts[2].address,
      registrarWallet: accounts[3].address,
      recipient: accounts[4].address,
      credentialId,
      transcriptHash,
      destination,
      createCredentialTxHash: created.hash,
      createCredentialGasUsed: created.receipt.gasUsed.toString(),
      stateAfterCreate: stateAfterCreate[0],
      approvals,
      deliveryTxHash: delivery.hash,
      deliveryGasUsed: delivery.receipt.gasUsed.toString(),
      authorizationId: deliveryArgs.authorizationId,
      finalState: finalState[0],
      finalVersion: finalState[1].toString(),
      finalRevoked: finalState[2],
      finalDetails: {
        transcriptHash: finalDetails[0],
        recipient: finalDetails[1],
        version: finalDetails[2].toString(),
        deliveryNonce: finalDetails[3].toString(),
        revoked: finalDetails[4],
      },
    },
  }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  process.exitCode = 1;
});
