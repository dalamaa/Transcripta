# X Layer TapeOut Accelerate alignment

Source reviewed: [official Build X Series page](https://web3.okx.com/xlayer/build-x-series), accessed 2026-12-02. The page lists the event window as 16 October 2026 to 7 December 2026, 23:59 UTC, and says submissions are made through the linked form. This is an evidence map, not a guarantee of eligibility or selection.

## Published participation requirements

| Published requirement | Transcripta evidence | Status and boundary |
|---|---|---|
| Build within TapeOut and use TapeOut circuits, contracts or on-chain data on X Layer, or run on X Layer DeWEB | Official processor/circuit 47 is called by the delivery adapter in the public workflow; independent academic processor and circuits are also deployed on X Layer | Demonstrated; no DeWEB claim |
| Explain product/service, target users, acquisition, revenue model and why users pay/return | README, [PITCH.md](PITCH.md), [HACKATHON_SUBMISSION.md](HACKATHON_SUBMISSION.md) | Proposed commercial plan, not current customer proof |
| Circuit projects provide processor address and circuit ID; apps provide access link and explain ecosystem use | Public app, official processor `0x69F...62cA` circuit `47`, independent processor `0x3E13...1d47` circuits `1` and `2`, evidence docs | Demonstrated with explicit distinction between official and independent infrastructure |
| Existing projects include substantial new development during the event | Git history records rebrand, encrypted-keystore deployment, public configuration, public workflow evidence and explorer-linked documentation on 2026-12-01 | Evidence is in `git log`; the organizer determines whether it satisfies its event definition |

The official FAQ says not all functionality must run inside a circuit, projects may use existing processors and a project must use TapeOut/X Layer while interfaces need not be on chain. Transcripta follows that model: application UX, encryption and authentication are outside the circuit; the delivery policy and academic policy execution are the TapeOut components.

## Published judging criteria

### 1. User Value and Commercial Potential

**Evidence:** [Nigeria case study](NIGERIA_CASE_STUDY.md), [institution onboarding](INSTITUTION_ONBOARDING.md), proposed managed-service licensing/integration/support models, demonstrated payment accrual and public delivery workflow.

**Assessment:** Strong problem evidence and a plausible institutional buyer. The continuity-layer model gives traditional universities a progressive path without immediate system-wide migration. The MVP still exposes wallets, signatures, OKB and deployment-time role configuration; no paying customer, university integration or revenue is claimed.

### 2. Innovation

**Evidence:** one-time approval plus recipient-specific delivery, independent verification, mandatory official circuit-47 delivery gate, and reusable NAND/LATCH/REF academic policy artifacts.

**Assessment:** The combination is differentiated for the target workflow. The implementation does not claim that the underlying transcript operations are impossible in Web2 or Solidity.

### 3. Ecosystem Integration

**Evidence:** official X Layer processor `0x69F663931209096037474d7C20402232E5C762cA`, circuit `47`, mandatory adapter policy event, independent processor on X Layer, circuit IDs `1` and `2`, public transaction evidence and the [ecosystem value record](ECOSYSTEM_VALUE.md). Read-only checks on 2026-12-02 confirmed chain ID `196`, factory registration, circuit metadata `(4,1,0,3)` and `eval(47, 0x03) = 0x01`.

**Assessment:** Meaningful official integration is present in delivery authorization. The current circuit evaluation consumes X Layer gas but is not claimed to create an automatic TapeOut payment. TapeRelay is not used and is not claimed. The independent processor is not official and is documented separately. Future circuit fabrication, transistor demand and TapeRelay adoption remain conditional on protocol economics and suitability.

### 4. Product Readiness and User Experience

**Evidence:** hosted URL, fictional record workflow, ordered role states, payment flow, recipient verification, error states, encrypted retrieval and public explorer links. Frontend build passed.

**Assessment:** Functional hackathon MVP. Privileged institutional wallets, visible OKB requirements, browser identity recovery, production storage redundancy, enterprise onboarding and real SIS integration remain blockers to production readiness. Blockchain complexity is reduced in the workflow but not yet commercially absorbed.

### 5. Demo Video

**Evidence:** [DEMO_SCRIPT.md](DEMO_SCRIPT.md) targets 2:50 and covers the Nigerian problem, product, target users, business model, TapeOut integration and limitations.

**Assessment:** Script ready. The video link is still a manual submission requirement.

## Remaining compliance actions

- Record the final demo video at no more than three minutes.
- Complete the organizer's form with the submitter's real identity and team details.
- Provide the requested 256 × 256 logo, maximum 10 MB, Telegram handle, project X account, contact email, team size and video link.
- Confirm the final deadline and any event-specific wording immediately before submission.

No outcome or eligibility guarantee is made here.

## Ecosystem value boundary

Transcripta's current value to X Layer is recurring institutional transaction activity: record registration, corrections, three accountable approvals, recipient-key registration, revocation and paid delivery. Its current value to TapeOut is mandatory use of an official circuit in delivery authorization plus a separately documented compatible academic processor. The [ecosystem value record](ECOSYSTEM_VALUE.md) distinguishes network gas, application payments, circuit-creation fees, transistor-resource economics and possible future commercial arrangements. It makes no claim that ordinary circuit evaluation pays TapeOut or that adoption guarantees protocol revenue.
