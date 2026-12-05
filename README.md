# Transcripta

**Your transcript. Without the wait.**
**Approve once. Deliver on demand. Verify independently.**

Transcripta is managed transcript infrastructure for universities. It starts **where academic approval ends**. A university keeps its own academic decision process, registers or imports approved records, and authorizes institutional certification. Eligible paid requests can then be fulfilled for a chosen destination without repeating academic approval. Universities are the prospective customers, graduates the beneficiaries, and receiving institutions the verifiers.

| Explore | Link |
| --- | --- |
| Public application | [transcripta.penipex.com](https://transcripta.penipex.com/) — existing read-only tour |
| Guided interactive demo | `/try` in the approved **local release candidate**; public deployment pending |
| Final approved video | [Watch the 2:59 demonstration](https://youtu.be/jkam7JhtDHY) |
| Judge path | [Independent judge guide](docs/JUDGE_GUIDE.md) |
| Blockchain proof | [Technical evidence](docs/TECHNICAL_EVIDENCE.md) · [13 decoded historical events](frontend/lib/mainnet-audit.ts) |
| Source and updates | [GitHub](https://github.com/dalamaa/Transcripta) · [X](https://x.com/TranscriptaHQ) |

## The problem: a Nigerian starting point

Some paid transcripts arrive after the deadline that made them useful. Nigerian graduates have reported delays lasting weeks or months and missed admissions, scholarships or jobs; these are documented cases, **not a claim about every university**. [Punch](https://punchng.com/how-delays-in-transcript-processing-cost-us-major-academic-admissions-truncated-our-plans-graduates/) and [The Guardian](https://guardian.ng/news/transcript-processing-saga-how-not-to-treat-alumni-of-modern-varsities-polytechnics/) reported individual cases. The [Federal Ministry of Education digest](https://education.gov.ng/wp-content/uploads/2021/09/2019-NIGERIAN-UNIVERSITY-SYSTEM-STATISTICAL-DIGEST.pdf#page=383) treats transcript issuance time as a system measure. Service levels vary: [UNILAG's charter](https://unilag.edu.ng/wp-content/uploads/2024/02/UNILAG_ServiceCharter.pdf#page=14) states two weeks, while [ABU's handbook](https://abu.edu.ng/wp-content/uploads/2025/08/Handbook-of-Administrative-Procedures-UPDATED-21-03-2025.pdf#page=152) describes electronic procedures for newer records and a shorter target after a complete application.

Repeated manual work, record errors and alleged unofficial payments create further risks. [Trust Radio](https://trustradio.com.ng/en/concerns-over-clumsy-record-keeping-in-nigerian-universities/) reported record-keeping concerns; allegations are not findings. [The Guardian](https://guardian.ng/features/amid-hurdles-public-varsities-make-n12b-from-transcript-requests-in-5yrs/) reported existing transcript fee volume, which belongs to universities, not Transcripta. [University e-service outages have occurred](https://unilag.edu.ng/update-on-restoration-of-internet-connectivity-and-e-services/). Strikes and foreign-currency infrastructure costs are operational risks to evaluate in a pilot, not quantified Transcripta savings. Transcripta has not proved that its infrastructure solves those external conditions. [Nigeria evidence and boundaries](docs/NIGERIA_CASE_STUDY.md).

## Transcript-first solution

```mermaid
flowchart LR
  A[University's own academic approval] --> B[Register or import approved record]
  B --> C[Authorized certification]
  C --> D[Paid destination request]
  D --> E{Complete and eligible?}
  E -->|Yes| F[TapeOut-gated authorization and encrypted delivery]
  E -->|No| G[Institutional exception queue]
  G -->|Resolved| E
  F --> H[Recipient verifies and downloads]
```

**Automate the routine. Flag the exceptions. Resume automatically.** The refined local implementation preserves a paid request when its record is missing, incomplete or uncertified, flags it for the issuing institution, and resumes after resolution. Progressive onboarding can start with one cohort or historical backlog; a university need not digitize its whole archive first. The university retains academic authority, identity and pricing control. There is no mandatory sequential HOD, Dean or Registrar approval in the refined workflow, and no examination management.

The December 1 mainnet vault had ordered HOD, Dean and Registrar approvals. Those events are **historical evidence of an earlier implementation**, not the current product workflow. Refined certification and durable paid-request methods are locally validated and **not deployed** to that mainnet vault.

## Four product perspectives and guided journey

| Perspective | Experience |
| --- | --- |
| Graduate | Approved record, destination, request and payment status |
| Issuing institution | Records, routine fulfillment, exceptions, authorized corrections and history |
| Receiving institution | Recipient-bound retrieval, verification and download |
| Transcripta administration | Institution and service oversight; production controls remain planned |

The approved local `/try` candidate carries fictional graduate **Selene**, one request reference and one destination across those perspectives. Visitors select her record and destination; confirm **“Demonstration payment — no real funds charged”**; open the same request from the university view; verify and download a generated PDF; alter a grade and see a real SHA-256 mismatch; explore the historical mainnet timeline; and vary four conditions in a live read-only TapeOut evaluation. Each step advances after its required action. State is isolated in the visitor's browser tab through `sessionStorage`. The existing public site remains a separate read-only tour until deployment is approved.

![Local guided graduate step](docs/screenshots/guided-graduate-mobile.png)

![Local guided institution step](docs/screenshots/guided-institution-desktop.png)

![Local guided integrity step](docs/screenshots/guided-verification-desktop.png)

The guided payment, automatic issuer processing, notification and delivery are **modeled**. PDF byte generation and digest comparison are **genuine browser-local** checks but do not certify Selene against the mainnet vault. The official processor exercise uses real `eth_call` reads and creates no transaction or fee. The historical audit concerns a **different fictional record**. [Screenshots](docs/SCREENSHOTS.md) are product evidence, not receipt proof.

## Why blockchain and TapeOut

On-chain commitments, versions, authorized actors, destination commitments and delivery events let independent parties check what the vault recorded and whether a retrieved document matches the authorized version. They do not prove that the university's source academic decision was truthful.

The vault derives four eligibility facts: **approved or certified record**, **exact payment**, **recipient/destination/registered-key binding**, and **current non-revoked version**. Its mandatory adapter calls the official TapeOut processor `0x69F663931209096037474d7C20402232E5C762cA`, circuit **47**, three times: first pair, second pair, then their combined AND. A denied result, unavailable processor or unset adapter causes authorization to fail closed. An outage pauses new eligible deliveries. Equivalent rules could be built in Solidity or conventional software; TapeOut adds a separately addressable, inspectable policy execution boundary within the X Layer transaction.

The older approval path also used independent TAP-02-compatible processor `0x3E13fCae01FF723856Fb25Dbea5c90400BF91d47`, circuits **1** and **2**. It is **not** an official TapeOut processor. Official TapeRelay is **not integrated**. [Dependency audit](docs/TAPEOUT_DEPENDENCY_AUDIT.md).

## X Layer proof and academic audit history

| Historical deployment | Exact identifier |
| --- | --- |
| X Layer mainnet | Chain ID `196` |
| Earlier CredentialVault | [`0xA0AF92b3dbd6C237ca71cD802Fb82Bb8DccBcAe9`](https://www.oklink.com/xlayer/address/0xA0AF92b3dbd6C237ca71cD802Fb82Bb8DccBcAe9) |
| Official policy adapter | `0x9ca1F3Cf0B89bb9354Be03D58Ba53Ef137451129` |
| Official processor / circuit | [`0x69F663931209096037474d7C20402232E5C762cA`](https://www.oklink.com/xlayer/address/0x69F663931209096037474d7C20402232E5C762cA) / `47` |
| Independent processor / circuits | `0x3E13fCae01FF723856Fb25Dbea5c90400BF91d47` / `1`, `2` |

On December 1, 2026, the earlier vault registered fictional credential `0x4ee739878e0fe1a4cc0313450e0b125d557325223e115daf3f770f6989e0dbcc` at version 1 with commitment `0x5bd146d983be28ff33b0542d37062c0dce96466cbe0104e770b1a90bf03e2a3d`. Three historical role events reached version 4. An [issuer correction](https://www.oklink.com/x-layer/evm/tx/0x503f0ddd1cc63e2307dcbf53d72c87e624872e9122755cea100129963ab5580e) changed the commitment to `0xa2719483b1228fbc14f8d4379c731465a81480b3a68ce4042ee94bd14df04a3c` at version 5; three reapprovals reached version 8. The old and new commitments are reconstructed from two events. The correction log did **not** emit a reason or supporting evidence commitment.

The [paid delivery receipt](https://www.oklink.com/x-layer/evm/tx/0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5) has status `0x1`, used **167,038 gas** and carried **0.0001 OKB** in value. It emitted `DeliveryPolicyEvaluated` (`inputs=0x0f`, `allowed=true`, expected/current version `8`) and `DeliveryAuthorized` (credential, recipient, destination commitment, authorization ID, corrected hash, version `8`, nonce `1`). Payment is transaction value and accrued vault state, **not a separate payment event**. At the documented `20,000,001 wei` gas price, this receipt's fee is **0.000003340760167038 OKB**, separate from the application payment. The entire historical run used **8,803,145 gas**, including funding and deployment, at **0.000176062908803145 OKB** in gas.

The [Registrar reapproval receipt](https://www.oklink.com/x-layer/evm/tx/0x16b66265aa784860091274e96f1e287207707f331fe09e9ad91d38b2493b1064) was confirmed through two X Layer RPC endpoints (block `77346604`, December 1 at 09:00:40 UTC). OKLink lookup availability is inconsistent for several historical hashes; the cause is unknown. The [13 decoded event entries](frontend/lib/mainnet-audit.ts) expose exact log fields, actors, authority, timestamps, versions and separately labeled inferred commitments. Public RPC does not expose `debug_traceTransaction`; the receipt proves the policy and delivery events, while wiring and a local fork trace support the three nested calls. [Complete receipts and accounting](docs/TECHNICAL_EVIDENCE.md).

![Historical mainnet event history in the local guided candidate](docs/screenshots/guided-mainnet-history-desktop.png)

![Live read-only TapeOut condition controls in the local guided candidate](docs/screenshots/guided-tapeout-desktop.png)

## Privacy, resilience and trust boundaries

Transcript content stays off-chain. The vault stores commitments, wallet addresses, versions, destination hashes, payment and authorization facts. The encrypted relay stores ciphertext; the recipient browser checks hash and authorization against chain state before display. Authorized corrections preserve earlier logs; revocation blocks future authorized access. Copies already downloaded cannot be recalled. A chain proves recorded history and integrity relationships, not the truth of the original grade.

The relay has **two processes on one VPS**: process failover, not geographic redundancy. Previously preserved authorized transcripts can remain accessible during an optional university record-service outage **if** the app, chain, encrypted storage and recipient identity remain available. Public production APIs deny signing, administration, queue and storage mutation. The guided state is tab-isolated and cannot alter shared records. [Release boundaries](docs/SUBMISSION_RELEASE_CANDIDATE.md).

## Managed university adoption and commercial potential

The intended B2B SaaS service gives universities ordinary institutional authentication and securely managed signing identities mapped to individual authorized users. The earlier proof of concept used separately provisioned role wallets and required signatures, OKB and gas for writes. Production users should not have to create, fund, connect or manage crypto wallets. Transcripta would operate transaction submission, gas, TapeOut integration, monitoring and support, preserving university academic authority and personal accountability. Production authentication, automated identity provisioning, verified institutional sender identity, Naira settlement, recovery and tenant isolation are **planned**, not implemented. White-label branding, university website integration and custom domains are proposed onboarding options.

This transforms an existing paid academic service. Potential revenue includes institutional licensing, onboarding/integration, per-delivery fees and support; universities retain their own transcript fee income subject to agreed terms. There are no claimed customers, signed pilots or current Naira settlements.

| **Illustrative assumptions only** | Result |
| --- | ---: |
| 10 universities × 5,000 graduates yearly | 50,000 graduates |
| Two requests per graduate | 100,000 deliveries |
| ₦15,000 transcript fee | ₦1.5 billion gross institutional payment volume |
| ₦150 platform fee per fulfilled delivery | ₦15 million annual platform revenue |

These figures are **not** actual revenue, contracted prices, customer demand or a validated forecast. The low per-delivery fee is an adoption-oriented assumption, with licensing and onboarding as other possible revenue. Acquisition starts with Registrars, university management and ICT directors, using a limited department, cohort or backlog pilot. Measure turnaround, workload, corrections, reconciliation, availability and satisfaction, then expand. Recurring requests, accumulated certified records and integrated workflows may support retention. Nigeria is an evidence-backed starting market; expansion elsewhere requires local policy and integration work. [Onboarding](docs/INSTITUTION_ONBOARDING.md) · [commercial assumptions](docs/ECOSYSTEM_VALUE.md).

## Ecosystem activity: an illustrative scenario

Assume **one** certification transaction for each of 50,000 previously registered records, **one** paid-request transaction and **one** delivery-authorization transaction for each of 100,000 deliveries. That simplified unbatched model gives **250,000 X Layer transactions annually**. Actual counts can differ because local registration and certification are separate functions, key registration may be required, and batching, corrections or retries alter totals. Three circuit-47 calls per eligible delivery give **300,000 official TapeOut evaluations**. These are assumptions, not observed adoption. Read-only `eth_call` evaluations create **no transaction fee**. X Layer gas is network revenue, not automatically OKX corporate revenue; no direct TapeOut revenue from demonstrated evaluations is established. Future official circuit creation might require protocol resources and fees. [Economic analysis](docs/ECOSYSTEM_VALUE.md).

## Capability and production roadmap

| Class | Capability | Limit |
| --- | --- | --- |
| **Historical mainnet** | Earlier registration, correction, role events, recipient key, actual OKB paid delivery and official circuit-47 event | Earlier vault; no refined certification or durable request selectors |
| **Validated local fork** | Imported-record certification, paid request preservation, destination update, exception resumption, encrypted delivery and verification | Disposable Anvil fork, fictional data |
| **Genuine browser-local `/try`** | Session-isolated actions, PDF bytes and SHA-256 verification/tamper failure | No chain certification of Selene |
| **Genuine read-only X Layer `/try`** | Four visitor-controlled bits and three official circuit-47 calls | No transaction, payment or delivery authorization |
| **Modeled `/try` behavior** | Naira payment, issuer processing, recipient notice and delivery | No charge, email or shared mutation |
| **Planned production** | Institutional auth, managed per-user signing, verified sender, Naira settlement, tenant isolation, resilient storage and SIS integration | Requires institutional, security and operations validation |

## Hackathon work and judging

Repository history records the Transcripta product, contracts and TapeOut integration, X Layer mainnet proof, encrypted retrieval, refined local certification/request flow, public read-only boundary, guided demo, live evaluator and decoded academic history. The video is frozen and approved. The [official Build X Series page](https://web3.okx.com/xlayer/build-x-series) lists **User Value and Commercial Potential, Innovation, Ecosystem Integration, Product Readiness and User Experience, and Demo Video** as criteria, and asks for product/users, acquisition, revenue, retention, access and ecosystem details. Circuit projects should identify processor and circuit; its video recommendation is no more than three minutes. TapeOut gates delivery authorization and powers the read-only eligibility exercise. Browser integrity, encryption, payment modeling and UI flow do not run in TapeOut. The organizer decides eligibility; no selection guarantee is claimed. [Criteria evidence map](docs/JUDGING_CRITERIA.md).

## Founder

Transcripta is a **solo-developed** submission. Its founder holds a First Class degree in Information and Communication Science, began in freelance writing, and progressed into building automation tools and custom applications. No other team member or university partnership is claimed.

## Developer setup

Prerequisites: Node.js **22.12+**, npm and Foundry/Anvil. A public X Layer RPC is needed for fork and live read-only evaluations. The guided route needs no wallet, private credentials or paid infrastructure.

```bash
npm ci --prefix frontend
forge build
forge test
npm run dev --prefix frontend
```

Open `http://localhost:3000/try` while the development server runs. For the separate complete local fork, stop that server and run `node experiments/start-local-demo.mjs`. The local launcher uses throwaway accounts and a fork; it does not broadcast mainnet transactions. See [local operations](docs/LOCAL_DEMO_OPERATIONS.md), [architecture](docs/ARCHITECTURE.md), [technical evidence](docs/TECHNICAL_EVIDENCE.md), and [submission draft](docs/HACKATHON_SUBMISSION.md). If RPC is unavailable, live evaluation reports an error instead of inventing a result.
