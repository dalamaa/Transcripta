# TapeOut unique-capability audit

Evidence date: 2026-11-30. This audit uses official documentation, repository inspection, and read-only public RPC/HTTPS requests. No wallet signature, paid transaction, purchase, upload, marketplace action, public deployment, or third-party contact was performed.

## Decision in one paragraph

TapeOut has a real architectural opportunity for Transcripta, but the strongest value is not “a Boolean check in a Solidity transaction.” The defensible differentiator is a reusable, public, chain-addressed policy artifact: a circuit's netlist and evaluation semantics can be independently inspected and invoked by multiple university applications. DeWEB can extend that idea to a public verification shell whose bytes are resolved and checked from chain. TapeRelay can provide independent encrypted transcript storage, but only after an authorized circuit/container exists. Under the current $0 constraint, Transcripta has no project-owned DeWEB container, no TapeRelay developer key, and no genuine TapeRelay upload evidence.

The current repository therefore has one implemented zero-cost ecosystem proof—the read-only DeWEB resolver/contract check—and two integration paths ready behind a manual holder-authorization boundary. It does not claim that the product is already TapeOut-native in all three layers.

## Evidence table

| Integration | Actual capability | Customer value | What disappears if removed | Conventional substitute | Current evidence/status |
|---|---|---|---|---|---|
| Native circuit / REF policy | A processor stores a circuit netlist and evaluates it; TAP-02 defines NAND, LATCH and REF records and read-only evaluation semantics. | A university can publish a policy artifact that another vault can inspect and evaluate, rather than trusting only a private source repository. | The approval/delivery workflow can still run, but the shared native policy identity and cross-application replay disappear. | Solidity can reproduce the same Boolean output. | Live circuit 47 evaluation was previously proven on X Layer. TAP-02 is still Draft, so this is portability/inspectability, not a claim of lower cost or higher availability. |
| DeWEB access layer | TAP-10 describes `tape://` resolution to an ERC-6551 circuit container, on-chain files, block-pinned reads, independent-node agreement and byte verification without DNS, an indexer or a hosting server. | A recipient can verify the public interface and policy metadata against chain state even if a university web host is offline. | The verifier can still be hosted conventionally, but the chain-pinned, server-independent UI artifact is lost. | Static hosting can provide availability and HTTPS integrity. | X Layer DeWEB contracts contain code; the documented sample container was live-resolved but not opened and had no files. No VerifiGate site is published. TAP-10 is Draft and not independently audited. |
| TapeRelay encrypted storage | Client-side encrypted files, developer-key authorization, multi-node copies and verified retrieval. TapeRelay does not execute programs. | An already-authorized recipient can retrieve ciphertext without querying the university record service. | The MVP falls back to university/local storage; independent encrypted retrieval is lost. | S3/IPFS/another relay can store encrypted bytes. | Official relay discovery endpoints returned HTTP 200. No upload was attempted because no authorized circuit key exists. All five test nodes are currently operated by the TapeOut team. |
| TapeCode | A public authoring/publishing experience. | Faster circuit/site authoring only. | No customer capability; ordinary editors provide the same convenience. | Conventional IDE or build pipeline. | Public site exists, but its status as an official core protocol repository and a zero-cost publishing path were not verified. It is not security-critical to VerifiGate. |

The removal test is intentionally conservative: ordinary Solidity can reproduce the current policy result. TapeOut's measurable advantage here is the independently inspectable, reusable on-chain artifact and a common circuit identity, not an asserted gas or decentralization benefit.

## TapeRelay: every zero-cost route found

The official developer guide states that the test period has five official X Layer nodes, that each circuit receives 5 GiB per node, and that a file is stored on three operators by default. It also states that access permissions come from the circuit holder and that developer keys are created by the holder. See the [developer guide](https://taperelay.com/docs/DEVELOPERS.en) and [AI runbook](https://taperelay.com/docs/DEVELOPERS-FOR-AI.en).

The routes are:

1. **Existing opened container with discovery already written — genuinely zero transaction cost.** A holder can create a free developer-key signature in the official console, download the `trk1_…` key, and run the existing SDK upload/retrieve scripts. This is the only verified $0 route for files. It requires access to an existing X Layer circuit holder and an already-opened, node-registered container. The repository has no such VerifiGate key or container.
2. **Existing circuit without node discovery — not $0.** The holder must write the discovery nodes on chain, which requires gas.
3. **No application circuit — not $0.** Official setup creates a circuit, opens its container, and writes three nodes; the guide quotes about `0.08 OKB` plus gas. The free quota starts after setup.
4. **User identity/messages — free but not a transcript-store substitute.** The guide describes free messaging, but user identities cannot store files. This does not meet the encrypted-transcript availability requirement.
5. **Self-hosted/third-party nodes — not verified as available in the current test period.** The guide says third-party nodes are not open yet. No unsupported self-hosting claim is made.

Consequently, the approximately `0.08–0.09 OKB` is avoidable only when the holder already has the circuit/container/discovery prerequisites. It is not avoidable for creating VerifiGate's first identity under the current documented onboarding.

### Live relay evidence

`node experiments/taperelay-discovery-plan.mjs` performed only `GET /v1/info` requests:

```text
relay1.taperelay.com  HTTP 200  afterLastReferenceDays=30  afterNotOkDays=90  afterOverQuotaDays=90  inboxDays=3   uploadDays=30
relay2.taperelay.com  HTTP 200  afterLastReferenceDays=30  afterNotOkDays=90  afterOverQuotaDays=90  inboxDays=30  uploadDays=30
relay3.taperelay.com  HTTP 200  afterLastReferenceDays=30  afterNotOkDays=90  afterOverQuotaDays=90  inboxDays=30  uploadDays=30
```

The differing live `inboxDays` value is reported as returned; the application must not assume a single retention value without checking the selected nodes. No upload, replication confirmation, retrieval or decryption result exists yet.

## DeWEB: live read-only proof and limitations

`node experiments/xlayer-deweb-proof.mjs` queried `https://xlayerrpc.okx.com` at block `77322351` and returned chain ID `196`.

The following published X Layer addresses contained bytecode:

```text
TapeOut factory  0x1f09daefa827f02cbb40967cc91b259763760761  130 bytes
Container opener 0x536add8f30f03b69f6fbf29d425a816a0dc50106 2604 bytes
SiteRegistry     0xd6efb7adcc9c83dc4924ad56f6a8e4e969b9adb6  176 bytes
DomainBinding    0x68809fd2fb343aa57d0aeb7f33defe477c9666f9  176 bytes
DeWEB hub        0xe61a9c7213a6aa616c246a2b569e555b417b25ee 78 bytes
```

The TAP-10 sample processor `0x0565EA48CA41Ae559d8d491dbb0a9ec945DB551b`, circuit `1`, resolved to the documented container `0x374fa57399f356030847Eb0c56851bE9a1194E5D`; `accountOf` matched, but `isOpened` returned `false`, the container had no bytecode, `pathCount` returned `0`, and `fallbackPath` was empty. This is evidence that the published sample identity can be derived, not evidence of a usable public VerifiGate site.

The official [TAP-10 draft](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-10.md) explicitly marks the standard Draft and says the contracts/clients had internal review but no independent audit. VerifiGate should treat DeWEB as an experimental public verifier surface until the relevant contracts are sealed and independently reviewed.

## Reusable academic policies

The protocol-level composition mechanism is REF. Under [TAP-02](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md), a netlist can contain REF records that point to an existing circuit and connect its ports. This allows a university policy to be a named, reusable public circuit primitive or a composition of primitives. A new custom policy still needs a processor/resource path and a tapeout transaction; REF is not a free replacement for deployment.

The strongest multi-university architecture is:

- a public policy registry maps `policyId` and version to `(processor, circuitId, netlist hash, input/output schema)`;
- each university vault authenticates its own institutional wallets and supplies only the policy inputs;
- the vault calls the selected native circuit and persists the returned state/output;
- credential records pin the policy version and circuit identity so later policy changes do not rewrite history.

This can be added without redeploying the entire application if the policy reference is an explicit registry/configuration boundary. It does require a security review of who may add or supersede policy versions. The current vault is intentionally configured for the accepted delivery policy and should not be silently generalized before tests cover that boundary.

TapeOut does not replace issuer authentication, payment settlement, transcript encryption, recipient key enrollment, revocation or canonical records. Those remain application responsibilities.

## Public execution and testnet

The mainnet TapeOut/DeWEB addresses above are live on chain 196. `node experiments/xlayer-testnet-readonly-proof.mjs` is the reproducible testnet check and performs only `chainId`, block and `eth_getCode` reads against `https://testrpc.xlayer.tech/terigon`. The testnet is chain ID `1952`; the published mainnet addresses must not be assumed to exist there.

No sponsored deployment path was verified. A faucet can provide test OKB, but a faucet balance alone does not prove that TapeOut factory permissions, transistor resources, a custom circuit, or DeWEB/TapeRelay setup are available. No public deployment is claimed.

## Implementation changes in this audit

- Added [`experiments/xlayer-deweb-proof.mjs`](../experiments/xlayer-deweb-proof.mjs), a live read-only X Layer DeWEB contract/container/manifest probe.
- Added [`experiments/xlayer-testnet-readonly-proof.mjs`](../experiments/xlayer-testnet-readonly-proof.mjs), a targeted testnet chain/bytecode probe.
- Added `xlayer:deweb-proof` and `xlayer:testnet-proof` npm scripts.
- Updated [`experiments/taperelay-discovery-plan.mjs`](../experiments/taperelay-discovery-plan.mjs) to show the existing-container zero-cost route and its holder-authorization requirement.

No frontend redesign, public transaction, purchase, TapeRelay upload, or DeWEB write was added. The current local proof uses the independent TAP-02-compatible processor implementation documented separately; it is not represented as an official public TapeOut deployment.

## Prioritized plan

1. **TapeRelay first, only after manual authorization:** use an already-opened, node-registered X Layer circuit if the project owner has one; create a minimal developer key with `objects` scope in the official console, keep it in an untracked environment file, upload a fictional encrypted transcript, retrieve it from a separate process, verify the plaintext hash, test wrong-key rejection and replica status.
2. **DeWEB second:** publish a small public verifier shell only into a holder-controlled opened container, then verify its files at a pinned block from multiple RPC operators. Do not call it decentralized or production-ready while TAP-10 is Draft and the container/implementation is upgradeable.
3. **Policy reuse third:** implement the policy registry/version pinning boundary only after deciding who can register a circuit and after native LATCH deployment resources are available. Use REF composition where it reduces duplicated policy artifacts; do not claim that Boolean equivalence alone is a protocol advantage.
4. **Public deployment last:** use faucet-funded testnet only if the testnet has the required deployed contracts and a genuine native circuit path. Obtain explicit approval before any wallet action.

## Current component decisions

- **TapeOut policy circuits: CONDITIONAL GO.** The reusable public-netlist concept is supported by TAP-02 and live native evaluation exists, but the application does not yet own a native academic LATCH policy artifact.
- **DeWEB: CONDITIONAL GO.** The contract layer is live on X Layer and the read-only verifier is implemented; a VerifiGate publication is blocked by the lack of a holder-controlled opened container and by Draft/upgrade/audit limitations.
- **TapeRelay: CONDITIONAL GO, currently unexecuted.** A genuine zero-transaction route exists only with an already-opened, node-registered circuit and holder authorization. No such credentials are present, so no upload claim is made.
- **TapeOut-first product: CONDITIONAL GO.** Meaningful TapeOut-native advantages are technically identifiable, but the public, independently retrievable customer path remains an explicit integration milestone rather than a completed capability.
