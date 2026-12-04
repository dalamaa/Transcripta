# Narration / Visual Synchronization Plan

## Status

This plan replaces the timing in `docs/FINAL_NARRATION_SCRIPT.md` for the next audio pass. It is a timing plan only. The approved silent master, application, photographs, scene design and duration remain unchanged.

## Authoritative visual audit

The timeline below is based on the rendered master, not on approximate phase lengths or the current source constants.

- Master: `private/transcripta-phase4-final-amendments-silent-preview.mp4`
- SHA-256: `97622ad9877f145c81635c7a0bc8e7c1d10d1d19c88e5bbe92d2b0ef8451106b`
- Duration: `154.934 s`
- Video: H.264, `1920×1080`, `30 fps`, `4648` frames
- Audio: none
- Audit method: frame extraction at the master frame rate, contact sheets around every transition, and FFmpeg scene-change checks cross-checked against the visible rendered content

The current controller source still declares `PHASE2_START = 25`, a `157.4 s` calculated total, and scene boundaries beginning at 5 seconds (`frontend/components/presentation-experience.tsx:71-107`). Those values do not describe this approved rendered file. The master is therefore the time authority for this narration pass. The mismatch must be resolved in the presentation implementation before any future re-render, but this plan does not modify that implementation or the master.

## Rendered scene and event ledger

Times are master-video timestamps. Transition times are reported to the nearest rendered frame (approximately 33 ms); “stable” means the scene is visibly settled after a transition or loading frame.

| Master time | Rendered visual event | Timing note for narration |
| --- | --- | --- |
| `00:00.000–00:01.467` | Opening Transcripta brand / promise scene | Establish the human stakes over the opening title. |
| `00:01.467` | Problem photograph 1 begins appearing: Lost opportunities | The first problem card enters at the problem-scene cut; it is settled by about `00:02.0`. |
| `00:04.287` | Problem photograph 2 begins appearing: Repetitive processing and human errors | Fade/card threshold derived from the rendered problem-scene progress; settled shortly afterward. |
| `00:07.107` | Problem photograph 3 begins appearing: Corruption and revenue leakage | Keep the list concise; do not narrate a long case study here. |
| `00:09.927` | Problem photograph 4 begins appearing: Academic record manipulation | The manipulation message is visual first. |
| `00:12.747` | Problem photograph 5 begins appearing: Infrastructure interruptions | Leave room for the five-card composition to read. |
| `00:15.567` | Problems cut to the solution question: “Why repeatedly process an academic record that has already been approved?” | This is the problem-to-solution transition. |
| `00:21.633–00:22.367` | Transition into the recorded workflow; brief dark/loading frames | No narration. The pause prevents the narration from running over the load transition. |
| `00:22.500` | Graduate portal is stably visible | Selene’s initial overview and zero-request state are readable. A transient dashboard frame appears around `00:22.25`; it is not used as the narration anchor. |
| `00:24.900` | Student-details form is visibly open and populated | “Student details entry” begins here for narration purposes. |
| `00:29.500` | Destination form is visibly open | Destination entry, recipient and purpose are now on screen. |
| `00:34.800` | Destination is captured and the form is settled | Use this as the end of the destination explanation, not as the start of a new technical concept. |
| `00:37.800` | Review-and-pay screen is visibly settled | The review and local test payment are shown here. |
| `00:49.600` | Payment confirmation / request-received state appears | Keep the confirmation line extremely short. |
| `00:49.767` | My requests view appears with the new request | The request count and reference are the continuity proof. |
| `00:54.000–00:55.500` | Graduate request remains visible while delivery is processing | A quiet visual hold is preferable to rushed narration. |
| `00:56.000` | Institution dashboard opens; `Transcript deliveries` is visible by about `00:56.500` | The university-side continuity begins here. |
| `00:58.500` | Delivery status changes to `Delivery authorized` in the context panel | TapeOut authorization is visible before the recipient scene. |
| `01:00.250` | Delivery status changes to `Delivery received` | This is the handoff point. |
| `01:00.833` | Recipient access / notification page opens | The recipient sees the matching request. |
| `01:03.033` | Recipient verification page is visible | The independent verification action is now on screen. |
| `01:05.633` | Graduate portal returns with `Graduate status confirmed` | The final graduate-side status is visible. |
| `01:08.767` | Five-problem recap: “Five failure points. One continuity layer.” | Phase 3 value bridge. |
| `01:13.200` | Certified-record reuse scene | Reuse is visible before policy evaluation is introduced. |
| `01:18.167` | TapeOut policy evaluation scene | Four authorization conditions animate in this scene. |
| `01:24.233` | X Layer record-integrity and accountability scene | The hash/version/history responsibility boundary is visible. |
| `01:29.700` | Infrastructure-continuity scene | University service unavailable; separate encrypted delivery path visible. |
| `01:34.900` | Progressive institutional adoption scene | Existing systems and gradual certification are visible. |
| `01:40.000` | Historical X Layer mainnet execution evidence | Keep the local Selene walkthrough distinct from this historical public evidence. |
| `01:44.700` | Managed SaaS / institutional adoption scene | “Without the complexity” and institutional onboarding are visible. |
| `01:58.967` | Commercial calculator begins changing values | Start with neutral model language; do not announce the final amount yet. |
| `02:08.000` | Calculator has reached the full 10-university scenario and shows `₦1,500,000,000` gross payments | The final commercial figure is safe to name from here. |
| `02:15.167` | Ecosystem activity scene begins | Certifications, paid registrations and delivery authorizations reveal in sequence. |
| `02:25.000` | `250,000` potential X Layer transactions is visible | The TapeOut total is still animating. |
| `02:25.500–02:26.433` | Final rendered ecosystem frame shows `250,000` and `299,999` | The approved master does not display `300,000` before the cut; narration must say “nearly 300,000” or remain silent while the figures are read. |
| `02:26.500` | Closing brand scene begins | The closing has more than eight seconds of visual hold. |
| `02:34.934` | Master ends | Leave a clean tail; do not add audio beyond the approved master. |

### Phase boundaries measured from the rendered master

| Rendered scene | Master interval |
| --- | --- |
| Promise / opening | `00:00.000–00:01.467` |
| Five opening problems | `00:01.467–00:15.567` |
| Solution question / transition | `00:15.567–00:21.633` |
| Recorded workflow transition and loading | `00:21.633–00:22.367` |
| Graduate workflow | `00:22.367–01:08.767` |
| Five-problem recap | `01:08.767–01:13.200` |
| Certified-record reuse | `01:13.200–01:18.167` |
| TapeOut authorization | `01:18.167–01:24.233` |
| X Layer integrity | `01:24.233–01:29.700` |
| Infrastructure continuity | `01:29.700–01:34.900` |
| Progressive adoption | `01:34.900–01:40.000` |
| Historical X Layer evidence | `01:40.000–01:44.700` |
| Managed SaaS adoption | `01:44.700–01:58.967` |
| Commercial calculator | `01:58.967–02:15.167` |
| Ecosystem activity | `02:15.167–02:26.500` |
| Closing brand scene | `02:26.500–02:34.934` |

## Revised side-by-side narration timeline

Speaking estimates use the recommended rate in each row. The estimate is the spoken material only; the remaining time is an intentional visual pause. No segment is allowed to run into the next visual event.

| # | Exact visual window | Visible scene | Exact spoken words | Available | Words | Estimate / rate | Pause before next segment | Audio cue |
| ---: | --- | --- | --- | ---: | ---: | --- | ---: | --- |
| 1 | `00:00.000–00:04.300` | Opening promise, then the first two problem cards begin | “Imagine losing a scholarship because your university couldn’t deliver your transcript on time.” | 4.30 s | 13 | 4.22 s @ 185 wpm | 0.08 s | Sparse, sombre opening; one restrained note under the final clause. |
| 2 | `00:04.300–00:15.300` | Repetitive processing, unofficial charges, manipulation and outage cards accumulate | “Delays become paperwork. Repeated processing creates errors. Unofficial charges drain trust. Records can be manipulated. Outages stop the handoff.” | 11.00 s | 19 | 6.16 s @ 185 wpm | 4.84 s | Low sombre pad; leave the last cards partly unvoiced so they can be read. |
| 3 | `00:15.567–00:21.200` | Problem gallery gives way to the transformation question | “Why keep rebuilding a transcript request around a record that is already approved?” | 5.63 s | 13 | 4.33 s @ 180 wpm | 1.30 s | Gentle swell into the solution; no beat yet. |
| 4 | `00:22.367–00:24.950` | Graduate portal settles after the loading transition | “Transcripta. Approve once. Deliver on demand. Verify independently.” | 2.58 s | 8 | 2.53 s @ 190 wpm | 0.05 s | Music turns hopeful at “Transcripta”; keep the delivery clean and deliberate. |
| 5 | `00:24.900–00:29.200` | Selene’s student-details form and certified identity | “Selene starts with a certified academic record.” | 4.30 s | 7 | 2.27 s @ 185 wpm | 2.03 s | Warm, confident pulse; let the actual fields carry the detail. |
| 6 | `00:29.500–00:34.600` | Destination, recipient and purpose fields are entered | “She enters the destination, purpose and recipient details.” | 5.10 s | 8 | 2.59 s @ 185 wpm | 2.51 s | Same pulse; no new technical terminology. |
| 7 | `00:37.800–00:49.450` | Review screen and local test payment; confirmation follows at the end | “She reviews the same details and makes the local test payment.” | 11.65 s | 11 | 3.57 s @ 185 wpm | 8.08 s | Keep the music quiet under the payment action and confirmation hold. |
| 8 | `00:49.600–00:50.650` | Request-received confirmation | “Confirmed. Traceable.” | 1.05 s | 2 | 0.65 s @ 185 wpm | 0.40 s | Brief musical accent, then space for the reference. |
| 9 | `00:50.750–00:55.800` | My requests, count increase and processing state | “Her count rises to one, and the request remains traceable as it moves.” | 5.05 s | 13 | 4.22 s @ 185 wpm | 0.83 s | Confident pulse; avoid filling the long processing hold. |
| 10 | `00:56.000–01:00.700` | Institution dashboard, matching delivery row, authorization and received states | “The institution sees the same reference and authorizes delivery.” | 4.70 s | 9 | 2.92 s @ 185 wpm | 1.78 s | Add a subtle forward lift at “authorizes”; no dramatic impact. |
| 11 | `01:00.833–01:02.850` | Recipient notification and access to the official delivery | “The recipient opens that same request.” | 2.02 s | 6 | 1.95 s @ 185 wpm | 0.07 s | Keep the bed steady and unobtrusive. |
| 12 | `01:03.033–01:05.450` | Recipient verification page and verified transcript | “Independent verification confirms the transcript.” | 2.42 s | 5 | 1.62 s @ 185 wpm | 0.80 s | Small confirming lift, then breathe. |
| 13 | `01:05.633–01:08.550` | Graduate returns to the delivered request status | “Selene returns to a delivered status.” | 2.92 s | 6 | 1.95 s @ 185 wpm | 0.97 s | Resolve the product-demo pulse before the architecture recap. |
| 14 | `01:08.767–01:13.050` | Five-problem recap and continuity-layer bridge | “Those five failures now map to one accountable continuity layer.” | 4.28 s | 10 | 3.24 s @ 185 wpm | 1.04 s | Transition from warm pulse to precise, lightly percussive bed. |
| 15 | `01:13.200–01:18.050` | Certified record reused instead of restarting the queue | “A certified record can serve another approved request without restarting the queue.” | 4.85 s | 12 | 3.89 s @ 185 wpm | 0.96 s | Let the reuse animation breathe after “queue.” |
| 16 | `01:18.167–01:24.100` | Four TapeOut conditions reveal; success and fail-closed paths are shown | “Four conditions enter the official TapeOut processor. Success authorizes delivery; failure closes the path.” | 5.93 s | 14 | 4.54 s @ 185 wpm | 1.39 s | Precise, assured tone; slight emphasis on “official,” “success” and “failure.” |
| 17 | `01:24.233–01:29.700` | Certified hash, X Layer version/history and accountability message | “X Layer anchors certified content and version history. Records can be corrected; history cannot simply be erased.” | 5.47 s | 17 | 5.37 s @ 190 wpm | 0.10 s | No swell over the accountability sentence; let it land clearly. |
| 18 | `01:29.700–01:34.750` | University service unavailable; separate encrypted delivery path remains conditional | “During an outage, authorized transcripts remain available through separate encrypted delivery when services are online.” | 5.05 s | 15 | 4.86 s @ 185 wpm | 0.19 s | Restrained continuity cue; avoid implying an availability guarantee. |
| 19 | `01:34.900–01:39.800` | Existing systems, institutional authority and progressive adoption path | “Universities keep their systems and authority: start with pilots, then expand across faculties.” | 4.90 s | 13 | 4.22 s @ 185 wpm | 0.68 s | Broaden the music slightly; still practical, not triumphalist. |
| 20 | `01:40.000–01:44.450` | Historical public X Layer execution evidence | “This is historical X Layer mainnet evidence, separate from Selene’s local walkthrough.” | 4.45 s | 12 | 3.89 s @ 185 wpm | 0.56 s | Drop the music briefly under “historical” and “separate.” |
| 21 | `01:44.700–01:58.700` | Managed SaaS, institutional channels, adoption benefits and pilot path | “Powered by TapeOut and X Layer, without the complexity. Transcripta manages the infrastructure so Registrars and ICT teams keep their identity, pricing and existing systems without managing wallets. Start with institutional pilots, then expand across faculties and historical records.” | 14.00 s | 39 | 12.65 s @ 185 wpm | 1.35 s | Hopeful, confident lift; retain clarity over speed. |
| 22 | `01:58.967–02:07.700` | Commercial calculator changes from one university upward; final amount is not yet named | “At first, the calculator shows one university and grows as adoption grows. These are illustrative demand and fee assumptions, not a forecast.” | 8.73 s | 22 | 7.33 s @ 180 wpm | 1.40 s | Light forward motion; no announcement of the final naira figure yet. |
| 23 | `02:08.000–02:14.900` | Full calculator state: 10 universities and `₦1,500,000,000` gross payments | “At ten universities, the illustrative model reaches one point five billion naira in gross transcript payments—not committed revenue.” | 6.90 s | 19 | 6.00 s @ 190 wpm | 0.90 s | Confident but qualified; emphasize “illustrative” and “not committed revenue.” |
| 24 | `02:15.167–02:21.300` | Ecosystem rows reveal certifications, paid registrations and delivery authorizations | “Demand becomes recurring utility: certifications, paid registrations and delivery authorizations.” | 6.13 s | 10 | 3.24 s @ 185 wpm | 2.89 s | Uplifting but restrained; let each row read. |
| 25 | `02:21.500–02:24.700` | Corrections/authority activity note and accumulating X Layer/TapeOut totals | “Corrections and authority changes add activity as demand compounds.” | 3.20 s | 9 | 2.92 s @ 185 wpm | 0.28 s | Hold the musical bed; do not rush into the final counters. |
| 26 | `02:24.700–02:26.433` | Final ecosystem counters settle; on-screen values are `250,000` and `299,999` | **No narration.** The visual must carry the exact rendered figures. Do not say “300,000,” because that number is not displayed in the approved master before the closing cut. | 1.73 s | 0 | 0.00 s | 0.07 s | Music ducks nearly out; leave a deliberate reading window. |
| 27 | `02:26.500–02:34.200` | Closing brand scene: product promise, Nigeria-first/world-ready line and technology footer | “Transcripta. Your transcript, without the wait. Approve once. Deliver on demand. Verify independently. Starting with Nigeria. Built for the world.” | 7.70 s | 20 | 6.67 s @ 180 wpm | 0.73 s to master end | Full hopeful resolve, then a clean tail to `154.934`. |

## Why the previous rehearsal felt misaligned

The previous rehearsal used phase timings that were not measured against the rendered master. That caused three kinds of drift:

1. The opening narration was long enough to continue after the problem gallery had already changed state.
2. Workflow narration was attached to conceptual scene boundaries rather than the actual portal frames: the review, confirmation, institution delivery, recipient verification and graduate-status moments do not occur at the same offsets as the controller’s current source constants.
3. Commercial and ecosystem figures were announced as if their final values were already visible. In the master, the calculator reaches `₦1.5 billion` around `02:08`, while the ecosystem’s final rendered TapeOut counter stops at `299,999` immediately before the `02:26.5` closing cut.

This revision uses short narration blocks, visual-first entry points and intentional silence. The exact figures are never spoken before their corresponding counters appear, and the final ecosystem counters are left to the screen because the approved master does not display the rounded `300,000` value.

## Delivery direction

Use a natural, warm, professional voice with a subtle Nigerian accent. Begin with restraint and empathy, move to clear confidence when Transcripta appears, and become precise during TapeOut, X Layer and evidence scenes. A target of roughly `180–185 wpm` works for most lines; the short product lockup and accountability line may use `185–190 wpm` without sounding rushed.

Music should be a zero-dollar, royalty-cleared or original bed: sombre and sparse through the problem gallery, a gentle lift at Transcripta, a restrained pulse through the real workflow, a precise low bed for protocol evidence, and a hopeful resolve for adoption and the closing. The intentional silent windows above are part of the synchronization, not missing content.

No audio has been generated from this plan. No application, presentation scene, photograph, master duration or local blockchain state was changed.
