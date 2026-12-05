# Hackathon submission draft

This draft is for the X Layer TapeOut Accelerate submission form. It does not invent team details, social accounts or a video link.

The approved final local submission video is recorded in [FINAL_TRANSCRIPTA_VIDEO_APPROVAL.md](FINAL_TRANSCRIPTA_VIDEO_APPROVAL.md). Its SHA-256 is the freeze check; a public video URL still needs to be supplied in the submission form.

## Project name

Transcripta

## Short description

Starting with Nigeria, Transcripta tackles delayed academic transcripts, repetitive administrative processing, costly human errors, corruption, academic record manipulation, and missed scholarship and international education opportunities.

Our TapeOut-powered platform enables universities to validate and approve academic records once, automate subsequent paid transcript deliveries, and allow authorized recipients to verify records even when the university's record service is offline.

By reducing administrative overhead, strengthening academic integrity and making transcript payments traceable, Transcripta helps universities protect their revenue and reputation while giving graduates faster access to life-changing opportunities.

Universities can adopt Transcripta alongside their existing academic systems as a continuity layer or transition to it as their primary transcript infrastructure.

The public workflow uses official TapeOut circuit 47 for the delivery policy and a separately documented TAP-02-compatible processor for reusable academic approval policies. The outage claim applies to previously issued or authorized records and still requires Transcripta's encrypted storage and blockchain infrastructure to remain available.

## Target users

- Primary customers: Registrars, Vice-Chancellors and university management, Bursars, ICT Directors and academic affairs teams.
- Beneficiaries: graduates who need records for further study, scholarships or employment.
- Verification stakeholders: receiving universities, employers and credential evaluators.

Transcripta is positioned as a B2B managed academic infrastructure service for traditional universities that may have no Web3 expertise. The commercial product would abstract wallet operations, gas, TapeOut resource management, monitoring and support while preserving attributable identities for individual academic officers. The current MVP still requires injected wallets, user signatures, X Layer and OKB; embedded wallets, sponsored transactions, local-currency billing and institution-controlled settlement are proposed, not implemented.

## Customer acquisition and retention

Start with one Nigerian university and one graduating cohort. Approach the Registrar, academic affairs leadership, Bursar and ICT Director with a continuity-layer pilot alongside the existing student-information system. Measure turnaround time, workload, correction rates, payment reconciliation, availability, satisfaction and operating cost. Universities pay because they retain transcript revenue, reduce repetitive processing and improve accountability. New cohorts, alumni and multiple destinations create recurring demand.

Onboarding is intended to be progressive: verify the institution, configure roles and policy, start with one department or cohort, train staff on ordinary academic workflows, activate delivery, measure results and expand. This avoids requiring an immediate system-wide migration.

No partnership, paying customer or institutional endorsement is claimed today.

## Revenue model

Transcripta is intended to be managed infrastructure rather than a one-time software sale. Proposed institutional subscriptions, onboarding/integration fees, transaction-based service revenue, optional transaction revenue sharing and support/maintenance would let Transcripta manage underlying infrastructure costs while universities retain legitimate transcript revenue. The demonstrated OKB fee is a technical payment mechanism only; there is no Naira, invoicing or bank settlement integration.

## TapeOut and X Layer integration

- Official X Layer processor: `0x69F663931209096037474d7C20402232E5C762cA`, circuit `47`.
- Official integration: `VerifiGateTapeOutAdapter` is the mandatory delivery policy gate. The public delivery transaction called the adapter and emitted a policy decision event with fact-derived input `0x0f` and `allowed=true`.
- Independent processor: `0x3E13fCae01FF723856Fb25Dbea5c90400BF91d47`, academic circuits `1` and `2`. This is an independent TAP-02-compatible implementation, not an official TapeOut processor.
- TapeRelay: not integrated and not claimed.

The official circuit-47 evaluation is mandatory in the delivery authorization path. It creates genuine X Layer protocol usage inside an academic transaction, but ordinary evaluation is not claimed to pay TapeOut directly. Tapeout fees and transistor-resource requirements apply to circuit creation under the deployed implementation. See [ECOSYSTEM_VALUE.md](ECOSYSTEM_VALUE.md) for the current read-only economic evidence and official protocol sources.

Illustrative only: 10 universities with 5,000 graduates, two paid deliveries per graduate and three approvals per graduate could represent 250,000 annual approval-plus-delivery transactions under the current individual-transaction model. This is not current customer or revenue evidence and does not imply one new circuit per graduate.

## Public evidence

Hosted application: [transcripta.penipex.com](https://transcripta.penipex.com)<br>
Source: [github.com/dalamaa/Transcripta](https://github.com/dalamaa/Transcripta)<br>
Evidence: [judge guide](JUDGE_GUIDE.md), [technical evidence](TECHNICAL_EVIDENCE.md), [public deployment](PUBLIC_DEPLOYMENT.md)

## Development completed during the event

The public Git history records the Transcripta rebrand, encrypted-keystore deployment procedure, public X Layer configuration, mainnet deployment, fictional workflow, official TapeOut delivery evidence, explorer-linked documentation and submission materials. The organizer determines whether this satisfies the event's substantial-new-development requirement.

## Form fields that still require user input

- Submitter full name and nationality.
- Team background and actual team size, maximum four.
- 256 × 256 project logo, maximum 10 MB.
- Telegram handle.
- Project X account.
- Team contact email.
- Demo video URL, no more than three minutes.
