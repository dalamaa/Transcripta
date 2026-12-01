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

## Institutional adoption

Universities can adopt Transcripta in three ways:

- **Continuity layer:** keep the existing student-information system and retain approved credentials for independent delivery and verification.
- **Dedicated transcript infrastructure:** keep the student-information system but move transcript approval, payment, delivery and verification to Transcripta.
- **Primary transcript platform:** use Transcripta for institutions moving away from manual or fragmented transcript processes.

The MVP has not integrated a real university system. The recommended first pilot is one Nigerian university and one graduating cohort, measured by turnaround time, processing workload, correction rates, payment reconciliation, availability, graduate satisfaction and operating cost.

Administrator instructions are in [docs/INSTITUTION_ONBOARDING.md](docs/INSTITUTION_ONBOARDING.md). The Nigeria problem evidence is in [docs/NIGERIA_CASE_STUDY.md](docs/NIGERIA_CASE_STUDY.md).

## Commercial model

Proposed models are institutional licensing, implementation and integration fees, optional transaction revenue sharing, and support or maintenance. These are not current commercial arrangements.

Illustrative scale only: `5,000 graduates × 2 destinations × ₦15,000 = ₦150,000,000` gross annual transcript revenue. This is not actual revenue or a forecast.

The demonstrated payment is an on-chain OKB payment accrued in CredentialVault. It has not been converted to Naira or settled to a university bank account. The vault payment history and withdrawal permissions are documented in the public evidence record.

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

## Limitations

- No official TapeRelay integration is claimed.
- Both encrypted storage replicas share one VPS; this is not geographic redundancy.
- The independent TAP-02 processor is not an officially registered TapeOut processor.
- The VPS firewall needs production hardening.
- Initial institutional approvals still require authorized humans.
- Academic validation cannot prove the truth of the university's source data.
- Corruption, collusion and deliberate withholding cannot be entirely eliminated.
- Downloaded transcripts cannot be recalled, and browser identity recovery is limited.
- There is no WES or university production integration, Naira settlement or bank integration.
- The X Layer public RPC did not expose `debug_traceTransaction`; evidence uses receipts, events, immutable adapter wiring and live read-only calls instead of an opcode trace.

This is a hackathon MVP and should not be described as production-ready.
