# Final silent-master validation

## Artifact

- Output: `private/transcripta-final-voice-preparation/transcripta-phase4-final-voice-preparation-silent-preview-corrected.mp4`
- Duration: `157.400 seconds`
- Video: H.264, `1920×1080`, `30 fps`, `4,722` frames
- Audio: none
- SHA-256: `f835f009e3ff13a6c08df1e0abde12b2778e4a1e90559803c8fae30506b3c420`
- Source capture: `private/transcripta-final-voice-preparation/capture/video/52148b1364f6bb2e9fa4284efdefde0c.webm`
- Capture method: local Playwright browser recording of `/demo/presentation` on port `3100`, with recording mode enabled
- Rendering: the fresh source capture was trimmed to its measured presentation start and normalized to the measured closing transition, then encoded as a new corrected MP4; all earlier masters were preserved

## Rendered-frame timing correction

The stale 157.400-second export was not the timing authority: its first closing frame appeared at `156.767 s`, leaving only `0.633 s` for the closing scene. The live application and a fresh local capture were re-audited from rendered frames.

| Anchor | Measured value |
| --- | ---: |
| Fresh capture presentation start | `1.960 s` |
| Fresh raw capture first closing frame | `163.440 s` |
| Corrected master first closing frame | `150.400 s` |
| Corrected closing-scene hold | `7.000 s` |
| Normalization factor | `0.9313846916` |

The reproducible normalization command is recorded in `scripts/normalize_presentation_capture.py`. It uses the measured rendered-frame anchors and does not modify controller constants or application state.

## Targeted checks

| Check | Result |
| --- | --- |
| Dedicated Transcripta reveal appears before the graduate workflow | Pass — the reveal is fully legible in the transformation window and the graduate portal follows after a visual pause |
| Full USP remains on screen | Pass — `Approve once. Deliver on demand. Verify independently.` |
| Payment benefit narration window remains available | Pass — `00:43.000–00:49.500` is reserved for the three requested benefit phrases |
| Infrastructure wording | Pass — exact wording is in segment 16: `Securely preserved, certified transcripts can remain accessible during university outages.` |
| Final X Layer transaction counter | Pass — settles at `250,000` |
| Final official TapeOut evaluation counter | Pass — settles at exactly `300,000` |
| Closing brand scene | Pass — first closing frame at `02:30.400`; visible through the end of the `02:37.400` master |
| Counter read hold | Pass — rendered frame at `02:30.300` visibly shows exact `250,000` and `300,000`; no `299,999` frame is used as the final state |
| Audio | Pass — no audio stream, background music or sound effects |
| Presentation duration | Pass — `157.400 s`, under three minutes |
| Genuine product recording | Pass — the workflow remains the existing local browser capture; no new payment, identity or application state was created |

## Why the old `299,999` appeared

The old counter used an animated integer that was still one increment short at the end of the prior capture. The underlying model was always:

`100,000 delivery authorizations × 3 TapeOut evaluations = 300,000`

It was a render-timing problem, not an arithmetic or architecture value. The current presentation clamps both final totals to their exact terminal values during the last part of the ecosystem scene, and the corrected export preserves that hold before the closing transition.

## Scope boundaries

No application data, local contracts, delivery history, photographs, services or blockchain state were changed. No public deployment, transaction, paid service or audio-generation call was made.
