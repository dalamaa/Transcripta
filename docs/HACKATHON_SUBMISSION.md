# Hackathon submission draft

This draft is for the X Layer TapeOut Accelerate submission form. It does not invent team details, social accounts or a video link.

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

## Customer acquisition and retention

Start with one Nigerian university and one graduating cohort. Approach the Registrar, academic affairs leadership, Bursar and ICT Director with a continuity-layer pilot alongside the existing student-information system. Measure turnaround time, workload, correction rates, payment reconciliation, availability, satisfaction and operating cost. Universities pay because they retain transcript revenue, reduce repetitive processing and improve accountability. New cohorts, alumni and multiple destinations create recurring demand.

No partnership, paying customer or institutional endorsement is claimed today.

## Revenue model

Proposed institutional licensing, implementation/integration fees, optional transaction revenue sharing and support/maintenance. The demonstrated OKB fee is a technical payment mechanism only; there is no Naira or bank settlement integration.

## TapeOut and X Layer integration

- Official X Layer processor: `0x69F663931209096037474d7C20402232E5C762cA`, circuit `47`.
- Official integration: `VerifiGateTapeOutAdapter` is the mandatory delivery policy gate. The public delivery transaction called the adapter and emitted a policy decision event with fact-derived input `0x0f` and `allowed=true`.
- Independent processor: `0x3E13fCae01FF723856Fb25Dbea5c90400BF91d47`, academic circuits `1` and `2`. This is an independent TAP-02-compatible implementation, not an official TapeOut processor.
- TapeRelay: not integrated and not claimed.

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
