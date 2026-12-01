import { readFile } from "node:fs/promises";
import { encodeDeployData, encodeFunctionData, createPublicClient, formatEther, http } from "viem";

const rpcUrl = process.env.RPC_URL ?? process.env.XLAYER_RPC_URL ?? process.env.LOCAL_ANVIL_RPC_URL ?? "https://xlayerrpc.okx.com";
// This is used only as the JSON-RPC `from` field for eth_estimateGas. Supply
// ESTIMATE_FROM with the reviewed deployment EOA for a final estimate; this
// neutral default is never a signing account and is never broadcast.
const from = process.env.ESTIMATE_FROM ?? "0x0000000000000000000000000000000000000001";
const processor = process.env.COMPATIBLE_PROCESSOR_ADDRESS ?? "0x0000000000000000000000000000000000000001";
const vault = process.env.CREDENTIAL_VAULT_ADDRESS;
const okbUsd = process.env.OKB_USD ? Number(process.env.OKB_USD) : null;
const deliveryFee = BigInt(process.env.DEMO_DELIVERY_FEE_WEI ?? process.env.DELIVERY_FEE_WEI ?? "100000000000000");
const hod = process.env.HOD_WALLET ?? "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const dean = process.env.DEAN_WALLET ?? "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const registrar = process.env.REGISTRAR_WALLET ?? "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
const recipient = process.env.DEMO_RECIPIENT ?? "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65";
const recipientKeyId = process.env.RECIPIENT_KEY_ID ?? `0x${"33".repeat(32)}`;

const chain = {
  id: Number(process.env.CHAIN_ID ?? 196),
  name: "X Layer compatible processor estimate",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [rpcUrl] } },
};

async function artifact(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

async function estimate(publicClient, label, request) {
  try {
    const gas = await publicClient.estimateGas(request);
    return { label, gas: gas.toString(), okbAtQuotedGasPrice: null };
  } catch (error) {
    return { label, error: error instanceof Error ? error.message : String(error) };
  }
}

const factoryArtifact = await artifact("out/TapeOutCompatibleProcessor.sol/TapeOutCompatibleFactory.json");
const processorArtifact = await artifact("out/TapeOutCompatibleProcessor.sol/TapeOutCompatibleProcessor.json");
const vaultArtifact = await artifact("out/CredentialVault.sol/CredentialVault.json");
const adapterArtifact = await artifact("out/VerifiGateTapeOutAdapter.sol/VerifiGateTapeOutAdapter.json");
const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
const gasPrice = await publicClient.getGasPrice();
const factoryDeploy = encodeDeployData({ abi: factoryArtifact.abi, bytecode: factoryArtifact.bytecode.object, args: [] });
const processorCreate = encodeFunctionData({
  abi: factoryArtifact.abi,
  functionName: "createProcessor",
  args: ["VerifiGate compatible", "VGCPU", "TAP-02 development processor", 0n],
});
const netlist = "0x0100000a0100000d0100001200000005000005000000020000020000000800000900000006000006000000030000050000000b00000c000000040000060000000e00000e0000000f00000500000007000007000000110000100000000a00000d000000130000130000001400001200000015000015";
const refNetlist = `0x02${processor.slice(2).padStart(40, "0")}${"0000000000000001"}0301000002000003000004`;
const registerCircuit = encodeFunctionData({
  abi: processorArtifact.abi,
  functionName: "tapeout",
  args: [netlist, 3, 1],
});
const registerRefCircuit = encodeFunctionData({
  abi: processorArtifact.abi,
  functionName: "tapeout",
  args: [refNetlist, 3, 1],
});
const vaultDeploy = encodeDeployData({
  abi: vaultArtifact.abi,
  bytecode: vaultArtifact.bytecode.object,
  args: [processor, 1n, hod, dean, registrar, deliveryFee],
});
const adapterDeploy = encodeDeployData({
  abi: adapterArtifact.abi,
  bytecode: adapterArtifact.bytecode.object,
  args: ["0x69F663931209096037474d7C20402232E5C762cA", 47n, from],
});

const estimates = [];
const factoryDeploymentEstimate = await estimate(publicClient, "TapeOutCompatibleFactory deployment", { account: from, data: factoryDeploy });
estimates.push(factoryDeploymentEstimate);
if (process.env.COMPATIBLE_FACTORY_ADDRESS) {
  estimates.push(await estimate(publicClient, "factory.createProcessor", {
    account: from,
    to: process.env.COMPATIBLE_FACTORY_ADDRESS,
    data: processorCreate,
  }));
}
if (process.env.COMPATIBLE_PROCESSOR_ADDRESS) {
  estimates.push(await estimate(publicClient, "processor.tapeout academic circuit", {
    account: from,
    to: process.env.COMPATIBLE_PROCESSOR_ADDRESS,
    data: registerCircuit,
  }));
  estimates.push(await estimate(publicClient, "processor.tapeout REF wrapper", {
    account: from,
    to: process.env.COMPATIBLE_PROCESSOR_ADDRESS,
    data: registerRefCircuit,
  }));
}
const vaultDeploymentEstimate = await estimate(publicClient, "CredentialVault deployment", { account: from, data: vaultDeploy });
estimates.push(vaultDeploymentEstimate);
const adapterDeploymentEstimate = await estimate(publicClient, "VerifiGateTapeOutAdapter deployment", { account: from, data: adapterDeploy });
estimates.push(adapterDeploymentEstimate);

if (vault) {
  const vaultAbi = vaultArtifact.abi;
  const credentialId = process.env.DEMO_CREDENTIAL_ID ?? `0x${"11".repeat(32)}`;
  const destination = process.env.DEMO_DESTINATION ?? `0x${"22".repeat(32)}`;
  const approvalData = encodeFunctionData({ abi: vaultAbi, functionName: "approve", args: [credentialId] });
  const currentVersion = BigInt(process.env.DEMO_CREDENTIAL_VERSION ?? "4");
  const registerKeyData = encodeFunctionData({ abi: vaultAbi, functionName: "registerRecipientKey", args: [credentialId, recipientKeyId] });
  const deliveryData = encodeFunctionData({ abi: vaultAbi, functionName: "requestDelivery", args: [credentialId, destination, currentVersion, recipientKeyId] });
  estimates.push(await estimate(publicClient, "CredentialVault.registerRecipientKey", { account: recipient, to: vault, data: registerKeyData }));
  estimates.push(await estimate(publicClient, "CredentialVault.approve", { account: hod, to: vault, data: approvalData }));
  estimates.push(await estimate(publicClient, "CredentialVault.requestDelivery", {
    account: recipient,
    to: vault,
    data: deliveryData,
    value: deliveryFee,
  }));
}

for (const entry of estimates) {
  if (entry.gas) {
    const okbWei = BigInt(entry.gas) * gasPrice;
    const okb = formatEther(okbWei);
    entry.gasPriceWei = gasPrice.toString();
    entry.okbAtQuotedGasPrice = okb;
    if (okbUsd !== null) entry.usdAtProvidedOkbPrice = Number(okb) * okbUsd;
  }
}

// These entries describe the complete workflow without pretending that a
// read-only public node has already deployed our contracts. The three
// constructor estimates above come from X Layer eth_estimateGas. The remaining
// values are gasUsed from the previously captured X Layer-mainnet fork run
// using the same compiled bytecode and calldata. No local receipt is presented
// as a public transaction receipt.
const workflowReference = [
  ["TapeOutCompatibleFactory deployment", factoryDeploymentEstimate.gas, "live X Layer eth_estimateGas"],
  ["factory.createProcessor", "2259906", "captured X Layer-mainnet fork receipt"],
  ["processor.tapeout academic circuit", "262051", "corrected local X Layer-mainnet fork receipt"],
  ["processor.tapeout REF wrapper", "189179", "corrected local X Layer-mainnet fork receipt"],
  ["CredentialVault deployment", vaultDeploymentEstimate.gas, "live X Layer eth_estimateGas"],
  ["VerifiGateTapeOutAdapter deployment", adapterDeploymentEstimate.gas, "live X Layer eth_estimateGas"],
  ["CredentialVault.setDeliveryPolicy", "47343", "corrected local X Layer-mainnet fork receipt"],
  ["CredentialVault.createCredential", "116522", "corrected local X Layer-mainnet fork receipt"],
  ["Recipient key registration", "51397", "corrected local X Layer-mainnet fork receipt"],
  ["HOD approval", "186113", "corrected local X Layer-mainnet fork receipt"],
  ["Dean approval", "188301", "corrected local X Layer-mainnet fork receipt"],
  ["Registrar approval", "190515", "corrected local X Layer-mainnet fork receipt"],
  ["recipient requestDelivery", "167038", "corrected local X Layer-mainnet fork receipt with fact-derived inputs"],
].map(([label, gas, source]) => ({ label, gas, source }));

const optionalWithdrawal = { label: "CredentialVault.withdrawPayments", gas: "61889", source: "successful local unit-test call trace" };
const hasAllWorkflowGas = workflowReference.every((entry) => entry.gas);
const workflowGas = hasAllWorkflowGas
  ? workflowReference.reduce((total, entry) => total + BigInt(entry.gas), 0n)
  : null;
const workflowWithWithdrawalGas = workflowGas === null ? null : workflowGas + BigInt(optionalWithdrawal.gas);
const costAtQuote = (gas) => {
  if (gas === null) return null;
  const wei = gas * gasPrice;
  const result = { gas: gas.toString(), wei: wei.toString(), okb: formatEther(wei) };
  if (okbUsd !== null) result.usd = Number(formatEther(wei)) * okbUsd;
  return result;
};
const paymentValue = {
  wei: deliveryFee.toString(),
  okb: formatEther(deliveryFee),
  usd: okbUsd === null ? null : Number(formatEther(deliveryFee)) * okbUsd,
};

console.log(JSON.stringify({
  readOnly: true,
  rpcUrl,
  chainId: await publicClient.getChainId(),
  from,
  quotedGasPriceWei: gasPrice.toString(),
  quotedGasPriceGwei: Number(gasPrice) / 1e9,
  deliveryFeeWei: deliveryFee.toString(),
  deliveryFeeOkb: formatEther(deliveryFee),
  okbUsdInput: okbUsd,
  estimates,
  workflowReference,
  optionalWithdrawal,
  workflowCostAtQuotedGas: costAtQuote(workflowGas),
  workflowPlusWithdrawalCostAtQuotedGas: costAtQuote(workflowWithWithdrawalGas),
  deliveryPaymentSeparateFromGas: paymentValue,
  workflowPlusPaymentAtQuotedGas: workflowGas === null ? null : (() => {
    const total = workflowGas * gasPrice + deliveryFee;
    return { wei: total.toString(), okb: formatEther(total), usd: okbUsd === null ? null : Number(formatEther(total)) * okbUsd };
  })(),
  workflowPlusWithdrawalAndPaymentAtQuotedGas: workflowWithWithdrawalGas === null ? null : (() => {
    const total = workflowWithWithdrawalGas * gasPrice + deliveryFee;
    return { wei: total.toString(), okb: formatEther(total), usd: okbUsd === null ? null : Number(formatEther(total)) * okbUsd };
  })(),
  note: "USD is intentionally omitted unless OKB_USD is supplied; the script never signs or broadcasts a transaction.",
}, null, 2));
