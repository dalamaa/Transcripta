# TapeOut-first architecture decision

> **Historical architecture record.** Its ordered HOD/Dean/Registrar circuit and role workspaces describe the earlier mainnet vault, not the refined transcript-first workflow. Transcripta now starts after a university's own academic approval; imported-record certification and durable paid requests are locally validated. The official circuit-47 delivery gate remains relevant. See [current architecture](ARCHITECTURE.md) and [README](../README.md). This record is preserved to explain the earlier blockchain evidence.

Evidence snapshot: read-only X Layer observations at blocks `77320444`–`77320445`, plus a fresh local Anvil fork run. No public transaction, purchase, marketplace contact, or TapeRelay object was created.

## Decision

Transcripta is now TapeOut-dependent for both local approval and delivery-policy paths. The approval circuit is evaluated by an independently implemented TAP-02-compatible processor deployed inside the local fork; the delivery policy calls the official forked X Layer processor. The encrypted relay is an independent local replicated adapter for this zero-budget demo, not TapeRelay. The independent processor is not represented as an official public TapeOut deployment.

The practical zero-budget architecture is:

1. Solidity authenticates institutional wallets, stores the credential record, checks payment and recipient binding, and persists the approval state.
2. `CredentialVault.approve()` calls `step()` and validates the returned transition.
3. `CredentialVault.requestDelivery()` derives four authenticated policy bits (approval state, exact payment, recipient/destination/key binding, and current non-revoked version) and passes the packed byte to `VerifiGateTapeOutAdapter.evaluateComposedAnd()` inside the delivery transaction. The adapter performs three native calls to the existing X Layer processor and fails closed on a processor failure or false result. A successful fully valid request therefore evaluates `0x0f`; that value is a result of the request facts, not a hardcoded argument.
4. The independent TAP-02-compatible processor now evaluates the academic approval circuit locally; this does not claim official TapeOut factory or public X Layer deployment.
5. TapeRelay remains a separate encrypted-storage integration. Its application identity circuit must not be conflated with the academic approval circuit.

This satisfies the immediate architectural test for the delivery policy: removing the configured TapeOut policy gate causes delivery to revert with `DeliveryPolicyFailure`; there is no Solidity-only fallback in a configured deployment.

## Protocol capability and Transcripta value

| Component | Supported capability evidenced | VerifiGate use | What is lost if removed | Current status |
|---|---|---|---|---|
| NAND circuit | Read-only `eval()` of a public, on-chain netlist | Delivery policy kernel | The configured delivery path cannot authorize | Live X Layer processor; local fork transaction proof |
| LATCH circuit | `step(state, inputs)` returns a transition; LATCH represents memory in the TapeOut model | Ordered HOD/Dean/Registrar state machine | Independently inspectable approval transition | Independent compatible processor in local fork; not official public deployment |
| REF/composition | Existing circuits can be referenced as black-box circuit elements; new composition still requires a taped-out circuit | Reuse shared policy primitives after deployment | Publicly reusable circuit building blocks | Protocol-supported; no custom VerifiGate tapeout available |
| TapeRelay | Encrypted, client-verified storage with multi-node copies | Transcript availability without university server | Independent retrieval of ciphertext | Documented, but not onboarded under `$0` |
| TapeCode | A public ecosystem editor/publishing site exists | Possible future authoring tool | Convenience only; no core protocol dependency | Not used; no official core-repository status established |

The official [TapeOut Protocol paper](https://tapeout.net/TapeOut-Protocol.pdf) describes NAND as the primitive, LATCH as state, circuits as on-chain netlists, black-box circuit reuse, and read-only evaluation callable by contracts. The [TAP-02 draft](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md) defines the circuit/netlist model and marks the standard as a draft. The official open-source ecosystem repositories are indexed under the [TapeOutProtocol GitHub organization](https://github.com/TapeOutProtocol), including [TapeKit](https://github.com/TapeOutProtocol/TapeKit). These sources describe protocol semantics; they do not prove that VerifiGate owns the resources needed to tape out a new circuit.

## Actual live execution evidence

### Native combinational circuit

The targeted live proof used:

- X Layer chain ID: `196`
- RPC: `https://xlayerrpc.okx.com`
- Processor: `0x69F663931209096037474d7C20402232E5C762cA`
- Circuit: `47`
- Function: `F(A,B,C,D) = (A AND B) OR (C AND D)`

`experiments/xlayer-composed-and.mjs` made 48 read-only calls at block `77320445`:

```text
X = F(A,B,0,0)
Y = F(C,D,0,0)
Z = F(X,Y,0,0)
```

All 16 four-bit rows matched `A AND B AND C AND D`. The all-true row returned `Z = 0x01`; every other row returned `Z = 0x00`. The composition is an application adapter, not a newly taped-out four-input circuit.

### Native policy inside the customer workflow

A fresh local deployment on an Anvil X Layer fork produced:

- `CredentialVault`: `0x851356ae760d987e095750cceb3bc6014560891c`
- `VerifiGateTapeOutAdapter`: `0xf5059a5d33d5853360d16c683c16e67980206f36`
- policy configuration transaction: `0x011235600a9811e632f8244c4933f2f8d6c27b0473aae20cc1dbefd6b6c312b4`
- HOD → `0x01`, Dean → `0x03`, Registrar → `0x07`
- delivery transaction: `0x760b30cd1332d0d6c270a8dbfd73e2a0ab33a219983cb75a6c938046259cdb5c`
- delivery authorization: `0xd5be0f86d51f873194951b2147c3e1499e3412b81c06417ba6b53b3bba624b50`

The local `debug_traceTransaction` shows:

```text
CredentialVault
  -> CredentialVault.previewDeliveryPolicyInputs()
  -> VerifiGateTapeOutAdapter.evaluateComposedAnd(fact-derived byte)
    -> processor.eval(47, 0x03) => 0x01
    -> processor.eval(47, 0x03) => 0x01
    -> processor.eval(47, 0x03) => 0x01
  <- true
```

The native processor address appears in the trace. This is strong local-fork evidence, not public X Layer execution.

### Public stateful-circuit investigation

The targeted live stateful circuit probe used processor `0x839bdD6fa7A66416A609A735e11DE5411B98574e`, circuit `4`, at block `77320444`:

```text
circuitInfo = [nIn=0, nOut=1, nState=2, elements=10]
netlist     = 0x02f044d395c91e77459e6b2155015e14f0dd9b349f00000000000000660001

state  step result with empty inputs
0x00   newState=0x01, output=0x01
0x01   newState=0x02, output=0x00
0x02   newState=0x00, output=0x00
0x03   newState=0x00, output=0x00
```

Its netlist is a REF wrapper around processor `0xf044d395c91e77459e6b2155015e14f0dd9b349f`, circuit `102`. It has no input bits and does not match the three authenticated approval inputs required by VerifiGate. It is not evidence that a reusable HOD/Dean/Registrar policy already exists.

The existing catalog evidence also found live `step()` support and no usable `beat()` persistence path in the inspected implementation. Therefore VerifiGate's application-owned persistence boundary is technically justified: TapeOut computes a transition; CredentialVault stores the canonical state.

## Correct custom approval circuit

Previous-state equations:

```text
H' = H OR H_req
D' = D OR (D_req AND H)
R' = R OR (R_req AND D AND H)
Approved = H' AND D' AND R'
```

Encoding:

```text
state bit 0 = HOD approved
state bit 1 = Dean approved
state bit 2 = Registrar approved
input bit 0 = HOD request
input bit 1 = Dean request
input bit 2 = Registrar request
output      = 0x01 iff next state is 0b111
```

The generated netlist in `experiments/credential-netlist.mjs` contains 15 NAND records and 3 LATCH records, 18 elements total, 117 bytes. It exhaustively checks all 8 states × 8 inputs and reachable transitions from `0x00`; the local checks cover simultaneous requests, out-of-order requests, repeated approvals, monotonicity, and attempted reset.

The netlist is taped out through the independent processor's standard-shaped `tapeout()` entry point in the local fork. This is a real registered netlist execution, but it is not an official TapeOut factory registration or a public X Layer transaction.

## Zero-budget deployment blockers

The targeted read-only deployment probe observed on X Layer mainnet:

```text
factory       0x1f09DAeFA827f02CBb40967cc91b259763760761
factory       isSealed = false
TAPEOUT_FEE   0.0013 OKB
transistors   0x3FA393d3081AcCff9E7989619B688235F6d3EE3F
NAND          2,100,000 minted / 2,100,000 cap
LATCH         1 token type; creator balance observed = 8,100
NAND creator balance observed = 305,758
```

The corrected circuit requires 15 NAND and 3 LATCH. The observed supply cap blocks minting. Read-only `safeTransferFrom`/burn mechanism probes establish an acquisition mechanism, but do not establish that a holder will transfer resources. Under the constraints “no purchases, no third-party contact, no public transaction,” there is no verified executable resource path for the custom circuit. The shortest future sequence is:

1. Obtain holder-signed ERC-1155 transfers of 15 NAND and 3 LATCH.
2. Pay the live `TAPEOUT_FEE` of `0.0013 OKB` plus transaction gas.
3. Call `circuits.tapeout(correctedNetlist, 3, 1)`.
4. Read `netlist`, `circuitInfo`, and `step()`; run all 64 state/input checks.
5. Configure a new CredentialVault only after the native circuit proof passes.

No step above was signed or broadcast. `experiments/xlayer-deployment-prereqs.mjs` and `experiments/prepare-corrected-tapeout.mjs` prepare read-only evidence and unsigned calldata only.

## TapeRelay boundary

The official [TapeRelay developer guide](https://taperelay.com/docs/DEVELOPERS.en) and [AI runbook](https://taperelay.com/docs/DEVELOPERS-FOR-AI.en) support:

- five official relay nodes during the test period;
- default storage on three operators, counted as stored after two copies;
- encrypted upload where nodes receive ciphertext, not the document key;
- client-side verification and independent retrieval;
- a developer key created by the circuit holder for backend access;
- a free test-period quota of 5 GiB per circuit per node.

The same documentation says a new application identity/container setup requires three transactions and a signature, approximately `0.08–0.09 OKB` plus gas. The free quota begins after setup. There is one documented zero-transaction variant: a holder can select an already-opened X Layer circuit whose node discovery is already written, then create a developer key with a free holder signature. VerifiGate currently has no such holder authorization or key, so no upload is claimed. The official nodes are currently operated by the TapeOut team, so this is useful independent storage but not a claim of permissionless operator diversity.

The repository's current `frontend/app/api/relay/route.ts` targets two independently stoppable local encrypted storage processes when `VERIFIGATE_RELAY_ENDPOINTS` is configured. It has passed the university-process stop test and the first-replica-stop replication proof, but it is not TapeRelay. No successful TapeRelay upload, replication confirmation, or developer-key authorization is claimed.

## Multiple-university model

After a real circuit is available, multiple universities can reuse one public policy circuit:

- the circuit exposes only policy bits and state transitions;
- each university's CredentialVault authenticates its own HOD, Dean and Registrar wallets;
- each vault supplies authenticated facts and stores its own credential records;
- any observer can inspect the same public netlist and replay the policy;
- transcript hashes, recipient addresses, destination identifiers, payment and versioning remain application inputs/state.

TapeOut does not authenticate institutional identities, encrypt documents, verify arbitrary PDF contents, or settle payments by itself. Those remain Solidity/application responsibilities. The value is a shared, independently inspectable executable policy kernel rather than a private Solidity implementation duplicated by each university.

## Reproduction commands

```bash
# Native four-input-AND composition: 48 read-only calls, no wallet
node experiments/xlayer-composed-and.mjs

# Targeted public stateful-circuit probe: read-only step/netlist calls
node experiments/xlayer-stateful-circuit-proof.mjs

# Corrected local circuit: 64 state/input simulations, no RPC write
node experiments/credential-netlist.mjs

# Local customer workflow with mandatory native delivery gate
forge build --use /opt/homebrew/bin/solc
LOCAL_ANVIL_RPC_URL=http://127.0.0.1:18546 node frontend/scripts/local-anvil-demo.mjs
cast rpc debug_traceTransaction <LOCAL_DELIVERY_TX> '{"tracer":"callTracer"}' --rpc-url http://127.0.0.1:18546
```

## Component decisions

- NAND / native combinational policy: **GO for the local TapeOut-first integration; CONDITIONAL for public deployment.** Live public read-only execution and local in-workflow transaction tracing are proven. A public VerifiGate transaction is not.
- LATCH / native approval state machine: **CONDITIONAL.** The corrected netlist executes through the independent TAP-02-compatible processor locally and through CredentialVault; official public processor/factory interoperability and public deployment remain unproven.
- TapeRelay: **CONDITIONAL, currently awaiting holder authorization.** A genuinely zero-transaction path exists only for an already-opened, node-registered circuit whose holder authorizes a developer key. VerifiGate has no such key or container, and the local adapter is not TapeRelay.
- TapeOut-first product overall: **CONDITIONAL GO.** The delivery decision now genuinely depends on native TapeOut in the configured local architecture. Full claims require a native custom LATCH circuit and a completed TapeRelay upload/retrieval proof.
