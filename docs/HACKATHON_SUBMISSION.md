# Hackathon submission draft — not submitted

This is proposed text for the [official X Layer Build X Series form](https://web3.okx.com/xlayer/build-x-series). Do not treat it as an updated entry. Check the form's current field limits and deadline before manually submitting.

## Project name and tagline

**Transcripta — Your transcript. Without the wait.**

## Short description

Transcripta is managed transcript infrastructure for universities. It starts after a university's academic approval: authorized staff certify approved records, graduates request destination-specific delivery, and receiving institutions verify the document. Eligible paid requests can be fulfilled automatically; exceptions return to the institution and resume after resolution. The delivery authorization path requires official TapeOut circuit 47 on X Layer.

## Main pitch

A graduate can earn a degree and still miss an admission, scholarship or job opportunity because a paid transcript arrives too late. Transcripta lets universities turn previously approved records into on-demand, verifiable deliveries without repeating academic approval for each destination. An authorized officer certifies the record; the graduate chooses where it goes; an eligible paid request is fulfilled automatically. Missing or incomplete records are flagged, and the original request resumes after correction. The recipient checks the document's integrity and authorization independently.

This is intended as managed B2B infrastructure for universities. We would operate transaction submission, gas and TapeOut while institutions retain academic authority and transcript pricing. A pilot could start with one Nigerian cohort or backlog alongside the university's existing systems, measure service outcomes, then expand. The December 1 X Layer mainnet proof includes a real 0.0001 OKB paid delivery gated by official TapeOut circuit 47. Our guided product demo lets judges perform the fictional connected journey and inspect the actual blockchain audit separately. No wallet or real payment is required for the demo.

## Target users, acquisition, retention and revenue

The university is the buyer; graduates are beneficiaries; receiving institutions and credential evaluators verify. We would approach Registrars, university management and ICT directors for a limited department, cohort or backlog pilot. Measure turnaround, workload, correction rates, reconciliation, availability and satisfaction. Continued transcript demand, accumulated certified records and established workflows could support retention. Potential revenue: institutional licensing, onboarding/integration, per-delivery service fees and support. No customer, pilot, contract, revenue or measured savings is claimed.

Illustrative only: 10 universities × 5,000 graduates × two requests = 100,000 deliveries annually. At assumed ₦15,000 transcript fee, gross institutional payment volume would be ₦1.5 billion; an assumed ₦150 platform fee per fulfilled delivery would be ₦15 million platform revenue. These are scenario assumptions, not current prices or forecast evidence.

## Ecosystem integration

X Layer mainnet chain ID **196**. Earlier deployed CredentialVault: **0xA0AF92b3dbd6C237ca71cD802Fb82Bb8DccBcAe9**. Official TapeOut processor: **0x69F663931209096037474d7C20402232E5C762cA**, circuit **47**. Adapter: **0x9ca1F3Cf0B89bb9354Be03D58Ba53Ef137451129**. Historical paid delivery: [0x64097928...369ef5](https://www.oklink.com/x-layer/evm/tx/0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5), status success, 167,038 gas, 0.0001 OKB value, policy input 0x0f, allowed true, version 8. Official circuit 47 is evaluated three times as a four-input AND; refusal or failure blocks authorization. A separate independent TAP-02-compatible processor at **0x3E13fCae01FF723856Fb25Dbea5c90400BF91d47** has circuits **1** and **2** for the older academic approval path. It is not official TapeOut. Official TapeRelay is not integrated.

An illustrative unbatched scenario of 50,000 record state transactions, 100,000 paid requests and 100,000 delivery authorizations yields 250,000 potential annual X Layer transactions. Three circuit reads per delivery yield 300,000 potential official evaluations. These are not actual activity or direct TapeOut revenue. Live read-only calls in the demo produce no fees.

## Demo, source and video fields

- Public application: [https://transcripta.penipex.com/](https://transcripta.penipex.com/)
- Guided interactive demo: [https://transcripta.penipex.com/try](https://transcripta.penipex.com/try)
- Repository: [https://github.com/dalamaa/Transcripta](https://github.com/dalamaa/Transcripta)
- Final demo video: [https://youtu.be/jkam7JhtDHY](https://youtu.be/jkam7JhtDHY)
- Deployed application commit: `9913aa04a63787df138bdc1f0cafde54ac0d52f1`
- Project X: https://x.com/TranscriptaHQ
- Detailed judge path: [JUDGE_GUIDE.md](JUDGE_GUIDE.md)
- Evidence: [TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md)
- Team: solo-developed. Founder has a First Class degree in Information and Communication Science, background in freelance writing, and now develops automation tools and custom applications.
- Contact name, email, Telegram, logo and other personal form fields: complete from the founder's verified details; none are invented here.

## Development during the event and limits

Repository history documents the Transcripta product, X Layer contracts and receipts, official policy integration, refined local certification/request/exception flow, guided interactive demo, browser integrity exercise and 13-event human-readable audit. The organizer determines whether this meets its substantial-new-development requirement. The December 1 HOD, Dean and Registrar events belong to the **earlier** vault and are historical evidence only. The refined workflow is local, not yet deployed at the old vault address. Guided payment and delivery are modeled; PDF integrity and live read-only TapeOut evaluation are genuine. No production institutional authentication, Naira settlement or tenant isolation is claimed.
