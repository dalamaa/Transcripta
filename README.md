# Transcripta

## Your transcript. Without the wait.

**Approve once. Deliver on demand. Verify independently.**

Starting with Nigeria, Transcripta tackles delayed academic transcripts, repetitive administrative processing, costly human errors, corruption, academic record manipulation, and missed scholarship and international education opportunities.

Our TapeOut-powered platform enables universities to validate and approve academic records once, automate subsequent paid transcript deliveries, and allow authorized recipients to verify records even when the university's record service is offline.

By reducing administrative overhead, strengthening academic integrity and making transcript payments traceable, Transcripta helps universities protect their revenue and reputation while giving graduates faster access to life-changing opportunities.

Universities can adopt Transcripta alongside their existing academic systems as a continuity layer or transition to it as their primary transcript infrastructure.

**Built on X Layer mainnet. Powered by TapeOut. Designed for universities. Built for the future of academic mobility.**

The outage claim applies to previously issued or authorized records and still requires Transcripta's encrypted storage and blockchain infrastructure to remain available. Universities are the primary customers; graduates are the beneficiaries; receiving universities, employers and credential evaluators are verification stakeholders.

Live application: [transcripta.penipex.com](https://transcripta.penipex.com)<br>
Source: [github.com/dalamaa/Transcripta](https://github.com/dalamaa/Transcripta)

## Built for universities. Powered by Web3.

Transcripta is a B2B managed academic infrastructure service. Universities are the paying customers; students and graduates are the beneficiaries and end users; receiving institutions, employers and credential evaluators are verification stakeholders.

The target institution is a traditional university that does not need blockchain expertise. Transcripta's job is not to teach academic staff about cryptocurrency. It is to make useful blockchain-backed accountability feel like an ordinary academic workflow. Staff work with records, approvals and corrections. Graduates request deliveries. Recipients verify results. Transcripta would manage the underlying chain operations, TapeOut resources, monitoring and support under an institutional service agreement.

| Stakeholder | Value from adoption |
| --- | --- |
| Universities | Approve once, reduce repeated processing, preserve legitimate transcript revenue and keep an attributable correction and delivery history. |
| Graduates | Request already-approved transcripts for new destinations without repeating the Registrar approval sequence. |
| Transcripta | Operate recurring institutional infrastructure and delivery services under proposed subscription, onboarding and transaction-based models. |
| X Layer | Gain recurring institutional transactions for record registration, approvals, corrections, revocation and paid delivery outside the existing crypto-native audience. |
| TapeOut | Provides a demonstrated official circuit policy use case in a real academic workflow, with a potential path to compatible policy circuits and, subject to suitability and economics, TapeRelay. |

The implemented write workflow abstracts contract reads, role checks, policy inputs, transaction confirmation and explorer links behind the university and graduate portals. Local demonstration identities and the historical mainnet run still involve signatures, gas and the demonstrated OKB delivery fee. The submission public tour disables those writes and needs no wallet. Embedded wallets or passkeys, sponsored transactions, Transcripta-managed gas and TapeOut resources, local-currency billing, institutional settlement and enterprise recovery are proposed commercial abstractions, not current features. Individual academic identities would remain attributable; a single unrestricted company wallet would not replace institutional role separation.

The intended adoption path is progressive: verify the institution, agree roles and academic policy, start with one department or graduating cohort, import selected records, train staff on the existing academic workflow, activate graduate delivery, measure turnaround and reconciliation, then expand. This continuity-layer model avoids requiring an immediate system-wide migration from an existing student-information system. See the [institution onboarding guide](docs/INSTITUTION_ONBOARDING.md) and the detailed [ecosystem value record](docs/ECOSYSTEM_VALUE.md).

## Why it matters

Universities keep legitimate transcript revenue while reducing repeated processing, manual record handling and opportunities for unofficial collection. Graduates receive faster access to records already approved by the institution, with fewer visits and fewer repeated approval steps. Recipients can check the approved record, recipient binding and document integrity against public chain state.

Transcripta does not claim to eliminate human error, corruption or collusion. It makes actions attributable, approval order explicit, payments visible and corrections versioned.

## What is live

The fictional public demonstration completed on X Layer mainnet, chain ID `196`, on 2026-12-01:

- Credential creation, correction, HOD approval, Dean approval and Registrar approval.
- Paid recipient-specific delivery with a real `0.0001 OKB` application payment.
- Official TapeOut processor `0x69F663931209096037474d7C20402232E5C762cA`, circuit `47`, called by the delivery adapter. The delivery transaction emitted `DeliveryPolicyEvaluated` with fact-derived input `0x0f` and `allowed=true`.
- An independently implemented TAP-02-compatible processor with academic base circuit `1` and REF wrapper `2` for the approval path. It is not an official TapeOut processor.
- Browser retrieval and decryption of encrypted fictional transcript data, including a university-service outage flag. The storage is Transcripta's encrypted local replica service, not official TapeRelay.

The public proof, exact addresses, receipts, costs, balances and limitations are in [docs/TECHNICAL_EVIDENCE.md](docs/TECHNICAL_EVIDENCE.md) and [docs/PUBLIC_DEPLOYMENT.md](docs/PUBLIC_DEPLOYMENT.md).

## How the product works

1. Registry staff validate academic data and create a transcript commitment.
2. HOD, Dean and Registrar wallets approve the same record in order.
3. The graduate chooses a destination and pays for a recipient-specific delivery.
4. CredentialVault derives authenticated policy facts and requires the official TapeOut circuit-47 adapter to allow delivery.
5. The recipient retrieves ciphertext, decrypts it with the enrolled browser identity, and checks the document hash and authorization against public chain state.

The university is not asked to sign every future delivery. Initial approvals still require authorized institutional participation. A downloaded document can be copied and cannot be recalled.

## Why TapeOut

TapeOut is an operational policy boundary in this implementation, not a decorative demo:

- The official circuit-47 adapter is mandatory for `requestDelivery`; a missing, reverting or denying policy call fails closed.
- The independent processor executes registered NAND, LATCH and REF netlists for a reusable academic approval artifact. CredentialVault authenticates wallets and persists canonical state, while the circuit evaluates the policy transition.
- These capabilities could be implemented conventionally, but TapeOut makes the selected policy logic separately addressable, inspectable and executable on X Layer. The advantage demonstrated here is protocol-level policy composition and evidence, not a claim that Solidity or Web2 cannot implement transcripts.

See [docs/TAPEOUT_FIRST_ARCHITECTURE.md](docs/TAPEOUT_FIRST_ARCHITECTURE.md), [docs/TAP02_COMPATIBLE_PROCESSOR.md](docs/TAP02_COMPATIBLE_PROCESSOR.md) and [docs/TECHNICAL_EVIDENCE.md](docs/TECHNICAL_EVIDENCE.md).

The consolidated dependency, public/local alignment, security and economic
audit is in [docs/TAPEOUT_DEPENDENCY_AUDIT.md](docs/TAPEOUT_DEPENDENCY_AUDIT.md).

## Institutional adoption

Universities can adopt Transcripta in three ways:

- **Continuity layer:** keep the existing student-information system and retain approved credentials for independent delivery and verification.
- **Dedicated transcript infrastructure:** keep the student-information system but move transcript approval, payment, delivery and verification to Transcripta.
- **Primary transcript platform:** use Transcripta for institutions moving away from manual or fragmented transcript processes.

The MVP has not integrated a real university system or provided self-service multi-university onboarding. The recommended first pilot is one Nigerian university and one graduating cohort, measured by turnaround time, processing workload, correction rates, payment reconciliation, availability, graduate satisfaction and operating cost. The commercial onboarding model is progressive: institutional verification, role and policy configuration, a limited cohort, staff training, graduate activation and measured expansion.

Administrator instructions are in [docs/INSTITUTION_ONBOARDING.md](docs/INSTITUTION_ONBOARDING.md). The Nigeria problem evidence is in [docs/NIGERIA_CASE_STUDY.md](docs/NIGERIA_CASE_STUDY.md).

## Commercial model

Transcripta is positioned as managed academic infrastructure rather than a one-time software sale. Proposed models are institutional subscriptions, onboarding and integration fees, transaction-based service revenue, optional revenue sharing, and support or maintenance. A low-upfront-cost pilot could let a university retain legitimate transcript revenue while Transcripta manages the underlying infrastructure expense. These are proposed models, not current commercial arrangements.

Illustrative scale only: `10 universities × 5,000 graduates × 2 destinations × ₦15,000 = ₦1.5 billion` gross annual institutional transcript revenue. This is not actual revenue, customer demand or a forecast. The assumptions and ecosystem transaction scenario are documented in [docs/ECOSYSTEM_VALUE.md](docs/ECOSYSTEM_VALUE.md).

The demonstrated payment is an on-chain OKB payment accrued in CredentialVault. It has not been converted to Naira or settled to a university bank account. The vault payment history and withdrawal permissions are documented in the public evidence record.

## Judge access and submission release candidate

The submission release candidate is a **functional local workflow plus a public read-only product tour**. The institution, graduate and recipient screens use clearly labeled fictional browser data, so judges can explore without a wallet or OKB. Public write operations, local signing, queue, identity, relay mutation and administration are disabled in production. The product tour creates no blockchain transactions or proof. The approved narrated video is frozen at `private/transcripta-final-storytelling-alternative.mp4` (SHA-256 `f16b699fed77b579f93bbd85586c374adf03a5915f04d11de8dea91bca7f3d7f`); it remains private and is intended for separate hackathon submission.

The existing X Layer mainnet vault and [actual transaction evidence](docs/TECHNICAL_EVIDENCE.md) show the earlier approved credential, correction, ordered approvals, paid delivery and official TapeOut circuit 47 evaluation. The **newer local vault architecture** additionally implements imported-record certification, durable paid requests, destination correction and later delivery; those writes are reproducible in a local Anvil fork and are not deployed to the existing mainnet vault. [Release boundaries and deployment procedure](docs/SUBMISSION_RELEASE_CANDIDATE.md) describe the distinction.

## Judge access

Start with [docs/JUDGE_GUIDE.md](docs/JUDGE_GUIDE.md) for a short read-only evaluation path. It links to the hosted application, source code, public contracts, OKLink receipts, the official TapeOut processor and the independent processor. A judge does not need our private wallets or OKB to inspect the public evidence.

Submission materials:

- [docs/JUDGING_CRITERIA.md](docs/JUDGING_CRITERIA.md)
- [docs/HACKATHON_SUBMISSION.md](docs/HACKATHON_SUBMISSION.md)
- [docs/PITCH.md](docs/PITCH.md)
- [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md)

## Reproduce locally

Prerequisites: Node.js 22.12+, Foundry/Anvil and repository dependencies.

```bash
FNM_DIR=/private/tmp/transcripta-fnm fnm exec --using 22.12.0 npm install --prefix frontend
forge build --use /opt/homebrew/bin/solc
FNM_DIR=/private/tmp/transcripta-fnm fnm exec --using 22.12.0 node experiments/start-local-demo.mjs
```

The local launcher forks X Layer mainnet, deploys the independent processor and CredentialVault, and starts the Next.js demo. It uses only throwaway local accounts. It is not public-chain evidence.

Run the regression suite:

```bash
forge test --use /opt/homebrew/bin/solc --fuzz-runs 128
FNM_DIR=/private/tmp/transcripta-fnm fnm exec --using 22.12.0 npm run build --prefix frontend
```

## Architecture and evidence

- [Architecture](docs/ARCHITECTURE.md)
- [Nigeria case study](docs/NIGERIA_CASE_STUDY.md)
- [Institution onboarding](docs/INSTITUTION_ONBOARDING.md)
- [Technical evidence](docs/TECHNICAL_EVIDENCE.md)
- [Public deployment record](docs/PUBLIC_DEPLOYMENT.md)
- [TapeOut-first architecture](docs/TAPEOUT_FIRST_ARCHITECTURE.md)
- [Independent processor](docs/TAP02_COMPATIBLE_PROCESSOR.md)
- [UX review and judge access](docs/UX_REVIEW.md)
- [Submission release candidate boundaries](docs/SUBMISSION_RELEASE_CANDIDATE.md)

## Current Capabilities, Trust Boundaries and Production Roadmap

The frozen release is a functional X Layer mainnet hackathon MVP. It demonstrates an approved academic credential moving through validation, institutional governance, paid delivery and recipient verification. The boundaries below are part of the product definition: they distinguish what is demonstrated today from what still depends on institutional operations, infrastructure hardening or future integrations.

### TapeOut ecosystem integration

**Current capability.** The delivery adapter requires the official TapeOut processor at `0x69F663931209096037474d7C20402232E5C762cA`, circuit `47`, to evaluate fact-derived delivery conditions. A denial or failed call prevents delivery authorization. The independent TAP-02-compatible processor also executes registered NAND, LATCH and REF netlists for the reusable academic approval artifact.

**Trust boundary.** The official processor and circuit-47 delivery path are integrated and demonstrated on X Layer mainnet. Transcripta's independent processor is not an officially registered TapeOut processor, and no official TapeRelay integration is claimed; encrypted storage uses Transcripta's local replica service. The public X Layer RPC also did not expose `debug_traceTransaction`, so the public evidence does not include an opcode-level trace.

**Production roadmap.** Future work may include official registration or ecosystem review of the independent processor, official TapeRelay onboarding if its operational requirements fit the product, and further interoperability and security testing. These are expansion milestones, not current capabilities.

### Infrastructure resilience

**Current capability.** Transcripta stores encrypted transcript ciphertext in two replicas and demonstrates process-level failover: a surviving replica can serve an already-authorized record when the other storage process is stopped. Previously authorized verification does not depend on the university's record service being online, provided Transcripta's encrypted storage and blockchain infrastructure remain available.

**Trust boundary.** Both replicas currently run on one VPS, so this is not geographic redundancy or protection from loss of that host. The VPS firewall also requires production hardening. The system does not claim a geographically distributed or multi-provider storage guarantee.

**Production roadmap.** Production deployment should add geographic or provider-separated replication, tested disaster recovery, monitoring and retention procedures, and hardened firewall and access-control rules.

### Human-governed academic integrity

**Current capability.** Registry staff validate and issue records; authenticated HOD, Dean and Registrar wallets approve them in order. CredentialVault persists monotonic approval state, records corrections as versions and automates later eligible deliveries without requiring another Registrar signature. Approval, payment and delivery actions remain attributable on chain.

**Trust boundary.** Authorized human approval is intentional institutional governance, not a missing automation feature. Transcripta cannot independently prove that the university's original source data is truthful, and it cannot entirely eliminate corruption, collusion, deliberate withholding or an authorized officer making a bad decision.

**Production roadmap.** Institutional deployments should define separation of duties, officer onboarding and removal, key recovery, audit review and incident-response procedures while preserving legitimate correction, review and dispute-resolution processes.

### Credential security and lifecycle management

**Current capability.** Recipient-bound encryption, ciphertext-only storage, credential integrity checks, destination and version binding, and revocation checks protect the verification workflow. Encryption keys are not placed in verification URLs, logs or blockchain state. Revocation prevents a revoked credential from being accepted for new authorized access.

**Trust boundary.** A document that was already downloaded cannot be remotely erased or recalled. Browser identity recovery and key rotation are limited in the MVP, and the security of a recipient's device and browser remains part of the trust boundary.

**Production roadmap.** Future releases should add portable identity recovery, governed key rotation, institutional security policies and a fuller privacy, retention and incident-response review.

### Institutional and commercial expansion

**Current capability.** The public MVP demonstrates paid transcript delivery with an on-chain OKB payment accrued in CredentialVault, while preserving university-controlled approval and revenue collection. It is designed to sit alongside an existing student-information system or become dedicated transcript infrastructure.

**Trust boundary.** There is no real university SIS or WES integration, Naira payment processing, bank settlement or claimed institutional partnership in this release. Administrative savings, infrastructure savings and customer demand remain to be measured; the commercial models described elsewhere are proposals, not current contracts or revenue.

**Production roadmap.** The proposed next phase is a Nigerian university pilot, SIS integration, Naira and bank settlement, potential credential-evaluator workflows, and measurement of turnaround time, workload, correction rates, availability, graduate satisfaction and operating cost.

### Technical evidence and reproducibility

**Current capability.** The release is supported by public transaction receipts, deployed bytecode, contract events, immutable adapter configuration, live circuit evaluations and 52 passing Solidity regression tests. Local execution traces additionally document the delivery call path through the official TapeOut processor. The public evidence guide provides the addresses, verification procedures and known boundaries.

**Trust boundary.** Because the X Layer public RPC did not expose `debug_traceTransaction`, public opcode-level traces are unavailable. The evidence therefore uses receipts, events, deployed bytecode, immutable wiring and live read-only calls rather than claiming an opcode trace. This remains a hackathon MVP and must not be described as production-ready.

**Production roadmap.** A production release should add trace-capable evidence or an independently operated observation path, formal security review, operational monitoring, documented incident response and reproducible long-term evidence retention.
