# Institutional adoption and ecosystem value

This document records the commercial and protocol propositions for the frozen Transcripta MVP. It separates current evidence from proposed managed-service capabilities and illustrative scale. It does not claim a customer, partnership, guaranteed network usage, TapeOut revenue share or production readiness.

## 1. Customer and adoption model

Transcripta is a B2B managed academic infrastructure service.

| Stakeholder | Current value proposition |
| --- | --- |
| Universities | Validate and approve a record once, automate eligible later deliveries, preserve legitimate service revenue and retain attributable academic authority. |
| Graduates | Request an approved transcript for a new destination without repeating the full institutional approval sequence. |
| Receiving institutions | Verify recipient binding, document integrity, approval state and delivery authorization against public state. |
| Transcripta | Operate the application, encryption service, chain integrations, support and future resource management as a managed service. |
| X Layer | Host recurring institutional record, approval, correction, revocation and delivery transactions. |
| TapeOut | Provide separately addressable circuit policy execution in the delivery workflow and a path toward reusable institutional policy artifacts. |

The target market includes traditional universities with no Web3 staff. The product objective is to make blockchain useful to universities, not to require academic officers to learn blockchain infrastructure.

### Current onboarding friction

The submission public tour is read-only and needs no wallet or OKB. The implemented write workflow, reproducible in the local fork, still exposes several Web3 requirements that a managed institutional service would need to abstract:

| Area | What the MVP does now | Commercial abstraction proposed, not implemented |
| --- | --- | --- |
| Authentication | The complete local write workflow uses attributable demonstration identities. The public submission tour disables writes and wallet sign-in. | Familiar institutional sign-in backed by individual embedded wallets or passkeys, with governed recovery and role changes. |
| Signing | Issuance, HOD, Dean, Registrar, recipient-key registration and delivery each require user-signed transactions. | Sponsored transactions and managed gas, while preserving one attributable signing identity per official. |
| Network and fees | The recorded mainnet delivery used OKB gas plus the `0.0001 OKB` vault payment; public tour entries make no payments. | Transcripta-managed gas and TapeOut resource costs, local-currency payment collection, invoicing and institution-controlled settlement. |
| Role configuration | Role wallets and policy addresses are configured through deployment and administrator procedures; the hosted UI is not self-service multi-university onboarding. | Institution-administered role provisioning, security review, recovery and change management. |
| Encryption | Recipient browser identity and key binding are generated through the browser workflow. | Enterprise key recovery, rotation, device enrollment and institutional privacy policies. |
| Support | The local fork runs the fictional multi-account workflow; the public tour exposes its screens and separate technical evidence links. | Staff training should cover records and approvals, not cryptocurrency operations; Transcripta would operate support and monitoring. |

The MVP therefore proves the academic workflow and protocol integration, not frictionless enterprise onboarding. A single unrestricted company wallet is not the proposed solution because it would remove individual academic accountability.

## 2. Progressive institutional adoption

A realistic continuity-layer pilot is:

1. Verify the institution, agree service terms and identify accountable officers.
2. Configure the academic policy, issuer and HOD, Dean and Registrar roles.
3. Start with one department or graduating cohort rather than migrating the entire student-information system.
4. Import or prepare selected records and validate the institution's grading and correction procedures.
5. Train staff on the existing academic workflow and exception handling.
6. Activate graduate transcript delivery and recipient verification.
7. Measure turnaround time, processing workload, correction rates, payment reconciliation, availability, satisfaction and operating cost.
8. Expand by cohort or department after the institution accepts the evidence.

The MVP supports fictional record entry, CSV preparation, validation, role-ordered approvals, recipient-bound delivery and verification. It does not claim a production SIS connector, self-service multi-university onboarding or an existing institutional pilot. A continuity layer lets a university retain its existing records system while using Transcripta for approved-credential delivery and verification; it avoids requiring an immediate system-wide migration.

## 3. Sustainable commercial model

Transcripta is intended to operate as managed infrastructure. Proposed revenue sources are:

- institutional subscription or platform fee;
- onboarding, configuration and SIS integration fees;
- per-delivery or transaction-based service revenue;
- optional institution-approved revenue sharing; and
- support, monitoring and maintenance.

The university keeps legitimate transcript revenue and can avoid paying for every repeated administrative approval as a separate staff action. Transcripta would manage application hosting, chain operations, gas buffers, protocol resources, encryption-service operations and support as part of its commercial cost model. These are proposed operating arrangements, not current features or agreements. The current demonstration only proves OKB payment collection and accrual in CredentialVault; it does not provide Naira processing, invoicing, bank settlement or measured cost savings.

## 4. Current X Layer value

The public fictional workflow generated actual X Layer activity for:

- independent factory and processor deployment;
- academic circuit registration;
- CredentialVault and adapter deployment;
- transcript creation and correction;
- HOD, Dean and Registrar approvals;
- recipient-key registration; and
- paid delivery authorization.

The recorded public run used `8,803,145` gas and `0.000176062908803145 OKB` in gas at the captured `20,000,001 wei` gas price. The graduate also transferred `0.0001 OKB` as the application payment; it accrued in CredentialVault and was not counted as network fee revenue. These are measured historical demonstration values, not a forecast.

The current public delivery transaction requires the official TapeOut circuit-47 policy evaluation. Therefore, a qualifying delivery creates both an application transaction and a protocol call within that transaction. A read-only `eval` does not itself pay TapeOut; the chain transaction consumes X Layer gas. No claim is made that the existing circuit evaluation automatically pays the TapeOut team or OKX.

X Layer's ecosystem value is recurring institutional activity outside the existing crypto-native audience. This is network usage, not a claim about OKX corporate revenue or profit.

## 5. Current TapeOut integration and economics

### Demonstrated now

- Official X Layer processor: `0x69F663931209096037474d7C20402232E5C762cA`.
- Official circuit: `47`.
- Delivery adapter: `0x9ca1F3Cf0B89bb9354Be03D58Ba53Ef137451129`.
- Public delivery transaction: `0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5`.
- The transaction emitted `DeliveryPolicyEvaluated` with fact-derived input `0x0f` and `allowed=true`.
- Independent TAP-02-compatible processor: `0x3E13fCae01FF723856Fb25Dbea5c90400BF91d47`, with academic circuits `1` and `2`. It is not an official TapeOut processor.

On 2026-12-02, read-only X Layer checks returned chain ID `196`, factory `cpuCount()` `477`, `isCPU(official processor)` `true`, `circuitInfo(47) = (4,1,0,3)`, and `eval(47, 0x03) = 0x01`. These checks confirm the public interfaces used by the documentation; they did not broadcast a transaction.

### What the official standards and interfaces say

The [TAP-02 specification](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md) defines the netlist and evaluation semantics. It documents that `eval` and `step` are read-only evaluation entry points, while `beat` persists state. Its tapeout operation is payable, checks netlist validity, burns the caller's top-level NAND and LATCH transistor count, stores the netlist and mints the circuit NFT; gates reached through `REF` are not burned again. TAP-02 explicitly says the fee is implementation-specific rather than a universal protocol fee.

The deployed official X Layer processor currently exposes `TAPEOUT_FEE()` as `0.0013 OKB`. The selected transistor contract `0x3FA393d3081AcCff9E7989619B688235F6d3EE3F` currently reports these token type constants and supply values:

| Read-only field | Value |
| --- | ---: |
| `NAND()` | `0` |
| `LATCH()` | `1` |
| `mintPrice()` | `0.00066 OKB` |
| `protocolFee()` | `0.00066 OKB` |
| `supplyCap()` | `2,100,000` |
| `minted()` | `2,100,000` |

These reads describe creation economics, not the cost of ordinary `eval` calls. A new official circuit would require the applicable transistor resources, token authorization/burn, the implementation's tapeout fee and X Layer gas. A `REF` composition can reuse a registered circuit without implying a second burn of the referenced gates. Transcripta would manage these resources in a commercial deployment; universities should not be expected to acquire protocol tokens directly.

The [TAP-10 deployment table](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-10.md#deployments) lists the X Layer processor factory as `0x1f09DAeFA827f02CBb40967cc91b259763760761` and the related protocol contracts. The TAP documents are drafts, and the deployment table does not by itself guarantee that every factory operation is permissionless or that a particular fee is paid to a protocol treasury. Those assumptions require current contract and governance verification.

### Future ecosystem contribution

The next possible contributions are:

- official review or registration of the independent academic policy processor, if the protocol's current governance and compatibility requirements permit it;
- fabrication of reusable official academic circuits when a university policy justifies the resources and fees;
- recurring evaluation of published official delivery policies through institutional deliveries;
- future TapeRelay adoption if its economics, retention and security model fit encrypted academic documents; and
- institution-specific policy circuits that can be inspected and reused without rebuilding the whole application contract.

These are not current TapeOut payments or guaranteed ecosystem revenue. Official TapeRelay is not integrated in this release.

## 6. Illustrative adoption scenario

The following is a scale illustration, not current customer evidence:

| Assumption | Illustrative result |
| --- | ---: |
| `10 universities × 5,000 graduates annually` | `50,000 graduates` |
| `2 paid deliveries per graduate` | `100,000 deliveries` |
| `3 individual approvals per graduate` | `150,000 approval operations` |
| Approvals plus paid deliveries under the current individual-transaction model | `250,000 on-chain transactions` |
| `50,000 × ₦15,000` transcript fee | `₦750,000,000` per delivery round |
| `100,000 × ₦15,000` two-delivery annual total | `₦1.5 billion` gross institutional transcript revenue |

Each eligible paid delivery would invoke the official TapeOut delivery policy in the current architecture. Future batching, sponsored transactions or other architecture changes could change transaction counts. The scenario does not imply that each graduate requires a newly fabricated TapeOut circuit.

## 7. Sources and boundaries

- [TAP-02: Circuit Netlist Format and Evaluation Semantics](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md) and its [MIT reference implementation](https://raw.githubusercontent.com/TapeOutProtocol/TAPs/main/assets/tap-02/reference.py).
- [TAP-10: DeWEB Access and Messaging Layers](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-10.md), including the X Layer deployment table and draft status.
- [TapeOut TAP repository](https://github.com/TapeOutProtocol/TAPs), which states that TAP texts are CC0 and example code is MIT.
- [TapeRelay developer guide](https://www.taperelay.com/docs/DEVELOPERS.en), which currently describes official-node setup as three X Layer transactions plus a signature at approximately `0.08 OKB + gas`, and developer keys as backend-only. TapeRelay is not used by Transcripta's current release.
- [Technical evidence](TECHNICAL_EVIDENCE.md) and [public deployment record](PUBLIC_DEPLOYMENT.md) for Transcripta's actual receipts and addresses.

The MVP demonstrates protocol use. It does not prove production availability, geographic storage, automatic institutional adoption, cost savings, commercial agreements, official TapeRelay integration or direct TapeOut revenue attribution.
