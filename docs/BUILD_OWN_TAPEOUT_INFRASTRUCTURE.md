# Build-Your-Own TapeOut Infrastructure Audit

Date: 2026-11-30

Scope: read-only protocol, source and deployment audit. No wallet was used, no faucet request was made, and no public transaction was signed or broadcast.

## Executive result

The $0/$1 route cannot currently be certified as a genuine public TapeOut deployment route.

* The official X Layer testnet is chain `1952`, but the official mainnet TapeOut, DeWEB, processor, transistor and beacon addresses all returned zero bytecode there at block `47636186`.
* The official TapeOut GitHub organization publishes TAP specifications, TapeKit and examples, but not a deployable Solidity factory/processor implementation.
* TAP-02 publishes an MIT reference evaluator and exact netlist semantics. It is sufficient to implement a compatible evaluator, but not sufficient by itself to reproduce the official factory, transistor economics, proxy/beacon topology or deployment permissions.
* The current X Layer mainnet factory is live and unsealed, but its implementation has changed to `0x336e9F0F4c3fEe7C8c803377e4DEA00293f4ae2a`, while the current TAP-10 deployment table lists an older implementation. OKX returned no verified ABI for the live implementation.
* Read-only `createCPU` calls from the observed processor creator and the funded protocol wallet reverted for every tested supply/mint-price combination. Therefore permissionless creation, creator initialization and a successful deployment gas estimate remain unproven.
* TapeRelay's official test-period nodes are operated by TapeOut; third-party storage nodes are not open. The public TapeRelay code and examples provide client/protocol code, not an official file-storage node implementation.

## Live evidence

### X Layer mainnet

Command:

```text
FNM_DIR=/private/tmp/verifigate-fnm npm run xlayer:deployment-prereqs
```

Observed at block `77325956`, chain `196`, RPC `https://xlayerrpc.okx.com`:

| Read | Result |
|---|---|
| Factory bytecode | 130 bytes |
| Factory implementation slot | `0x336e9f0f4c3fEe7c8c803377e4dea00293f4ae2a` |
| Registered processor count | 464 |
| Factory sealed | false |
| Factory `deployFee()` | `10,000,000` wei = `0.00000000001` OKB |
| Factory `protocolFee()` | `1,000,000` wei = `0.000000000001` OKB |
| Existing processor `TAPEOUT_FEE()` | `1,300,000,000,000,000` wei = `0.0013` OKB |
| Existing transistor token | `0x3FA393d3081AcCff9E7989619B688235F6d3EE3F` |
| Existing processor | `0x69F663931209096037474d7C20402232E5C762cA` |
| Token `mintPrice()` | `0.00066` OKB |
| Token `protocolFee()` | `0.00066` OKB |
| Token supply cap / minted | `2,100,000 / 2,100,000` |
| Existing creator balance | 305,758 NAND and 8,100 LATCH |
| Existing token `circuits()` | the existing processor address |
| Existing circuit 47 owner | the existing creator |
| `burnFrom(creator, NAND, 1)` from circuits | read-only call succeeded; no state changed |

The live factory ABI used by the scripts includes `createCPU(string,string,string,uint256,uint256) payable returns (address,address)`, selector `0x47f9b5fd`, plus the read-only registry and fee functions. This is an ABI-level observation, not verified source for the current implementation.

### Own-processor creation probes

Command:

```text
FNM_DIR=/private/tmp/verifigate-fnm OWN_PROCESSOR_SUMMARY_ONLY=1 \
XLAYER_FACTORY_CALLER=0x585d2DF4B8fDDA783B074555e6F3787e3fCB39D7 \
npm run xlayer:own-processor-proof
```

At block `77325565`, the following read-only `createCPU` probes all returned the exact RPC result `Execution reverted for an unknown reason`:

* supply 18, mint price 0
* supply 18, mint price 1 wei
* supply 10,000, mint price 0
* supply 10,000, mint price 1 wei
* supply 1,000,000, mint price 0.00066 OKB

The same matrix from the live protocol wallet also reverted. Supplying `deployFee + protocolFee` (`11,000,000` wei) instead of `deployFee` did not change the result. `eth_estimateGas` also returned `RPC Request failed` / `execution reverted`. The state-override calls were additionally rejected by the RPC with the same execution-reverted result. No creation occurred.

This means the current evidence does not establish that an arbitrary developer can create a processor, even though the factory is unsealed and exposes a creation selector.

### X Layer testnet

Command:

```text
FNM_DIR=/private/tmp/verifigate-fnm npm run xlayer:testnet-proof
```

Observed at block `47636186`, chain `1952`, RPC `https://testrpc.xlayer.tech/terigon`:

* the official factory returned zero bytecode;
* the known processor and transistor addresses returned zero bytecode;
* the published processor/transistor addresses checked by the prior experiment returned zero bytecode;
* the current mainnet factory implementation and both mainnet beacons returned zero bytecode;
* the official DeWEB opener, site registry, domain binding and hub addresses returned zero bytecode.

This is proof that mainnet addresses must not be reused on the testnet. It does not prove that a developer-deployed compatible contract would be impossible; it proves that no official TapeOut deployment was available at the checked addresses.

## Specification and source audit

The official [TAP-02 specification](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md) is Draft/CC0. It defines NAND, LATCH and REF records, reverse-only NAND references, forward-capable LATCH feedback, state layout, LSB-first packing, and the `eval`/`step` semantics. Its [reference implementation](https://raw.githubusercontent.com/TapeOutProtocol/TAPs/main/assets/tap-02/reference.py) is MIT Python and has no dependencies.

TAP-02 identifies the BNB Smart Chain `Circuits.sol`/`NetlistVM.sol` implementation as MIT source verified on BscScan, but explicitly says the X Layer implementation was not compared or read. The live X Layer implementation has since diverged from the implementation address listed in the standards table. Porting the BNB code would therefore be a new compatible implementation, not a verified copy of the live X Layer factory.

The [official TapeOutProtocol GitHub organization](https://github.com/TapeOutProtocol) exposes TapeKit, TAPs and the public list repository. [TapeKit](https://github.com/TapeOutProtocol/TapeKit) is MIT client/kernel/gateway code; [TapeTape](https://github.com/TapeOutProtocol/TapeTape) is an MIT DeWEB + TapeRelay example. Neither repository contains a deployable official Solidity processor factory, transistor token implementation, or X Layer deployment package.

The [TAP-10 specification](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-10.md) is also Draft/CC0. It specifies DeWEB containers, on-chain file verification and messaging, but it does not supply an official CPU deployment implementation. The specification warns that the relevant contracts were not sealed and had no independent audit at the documented revision.

## Resource scope and cost calculation

The existing live token is a separate ERC-1155-style contract associated with one processor. Its `supplyCap`, `minted`, balances, creator and `circuits()` association are all read from that token address. This is evidence that the deployed model scopes resource accounting per processor token contract, while the token implementation may be shared through a beacon. It is not proof that the current factory can create a new one under the present implementation.

If a new processor accepted the same token pricing and the observed one-call mint formula, the conditional native-value calculation would be:

```text
factory deploy fee                         0.00000000001 OKB
15 NAND: 15 * 0.00066 + 0.00066             0.01056 OKB
 3 LATCH:  3 * 0.00066 + 0.00066             0.00264 OKB
one tapeout                                0.0013 OKB
conditional total before gas               0.01450000001 OKB
```

This is not an executable quote: the new token's pricing is a constructor parameter, current `createCPU` reverted, and the tapeout fee and implementation are upgrade-controlled. No USD conversion is asserted.

The existing CredentialVault deployment has a separate live read-only estimate:

```text
gas: 2,077,911
gasPrice: 20,000,001 wei
estimated creation cost: 41,558,222,077,911 wei
estimated creation cost: 0.000041558222077911 OKB
```

The estimate is for the existing application contract only. It does not include a processor, token resources, circuit tapeout, DeWEB deployment, TapeRelay setup, or per-workflow transactions.

## Independent storage finding

The official [TapeRelay developer guide](https://taperelay.com/docs/DEVELOPERS.en) states that the test period has five official nodes, all operated by the TapeOut team; third-party nodes are not open. It requires circuit-holder authorization and states that a new setup involves three X Layer transactions and a signature, approximately `0.08 OKB + gas`. The [AI runbook](https://taperelay.com/docs/DEVELOPERS-FOR-AI.en) says the same and requires developer keys to remain backend-only.

The official [TAP-14 relay transport](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-14.md) has a reference messaging relay service in the separate TapeAPI project. That is not evidence of an official TapeRelay file-storage node implementation. A self-hosted TAP-14 relay could be described as compatible messaging infrastructure, but it would not be an official TapeRelay storage node and would not satisfy the independent encrypted-file-storage claim without an actual compatible storage protocol implementation and independent interoperability proof.

## Reproducible commands added or retained

All of these are read-only unless explicitly noted:

```text
npm run xlayer:factory-abi
npm run xlayer:deployment-prereqs
npm run xlayer:own-processor-proof
npm run xlayer:factory-gas-evidence
npm run xlayer:testnet-proof
npm run xlayer:estimate-vault-gas
```

The scripts print the RPC, chain ID and block. They do not contain private keys, do not invoke a wallet, and do not send transactions.

## Decisions and remaining restrictions

1. Reusing the existing mainnet processor remains the only proven TapeOut execution path, but it does not create VerifiGate's own custom LATCH circuit.
2. Creating a new processor through the live factory is **NO-GO pending a successful, explainable read-only `createCPU` call or verified current source**. The blocker is not the fully minted old transistor token alone.
3. Deploying the official TapeOut implementation to testnet is **NO-GO as an official route** because the official source/artifacts and testnet deployment are absent from the checked resources.
4. Building a compatible TAP-02 processor is technically feasible in principle under MIT/CC0 source terms, but requires a separately reviewed Solidity implementation, factory/registry/resource decisions, deployment bytecode, test vectors and a public testnet deployment. It must be labeled compatible, not official, and no deployment has been attempted.
5. Operating an official TapeRelay storage node is **blocked** during the documented test period. A compatible independent storage service would require a new implementation and interoperability proof; it must not be presented as TapeRelay.
6. No public transaction, purchase, faucet request, marketplace action or third-party contact was performed.
