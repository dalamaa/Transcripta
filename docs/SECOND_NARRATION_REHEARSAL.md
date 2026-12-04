# Second Narration Rehearsal

This rehearsal is a separate audio artifact. It does not modify the approved
silent master, presentation source, application, photographs or first
narration rehearsal.

## Inputs and outputs

- Master: `private/transcripta-phase4-final-amendments-silent-preview.mp4`
- Master SHA-256: `97622ad9877f145c81635c7a0bc8e7c1d10d1d19c88e5bbe92d2b0ef8451106b`
- Rehearsal: `private/transcripta-second-narration-rehearsal/transcripta-phase4-final-amendments-second-narrated-rehearsal.mp4`
- Timing manifest: `private/transcripta-second-narration-rehearsal/timing-manifest.json`
- Narration track: `private/transcripta-second-narration-rehearsal/narration-track.wav`
- Builder: `scripts/build_second_narration_rehearsal.py`
- Voice: installed macOS `Daniel` (`en_GB`), 190 wpm; the short proposition lockup uses 200 wpm
- Background music and sound effects: none

Each audio segment was synthesized independently, measured with `ffprobe`,
and placed at its audited visual start time. Later segments were never shifted
to accommodate an earlier segment. All segment windows pass with no overruns or
audio overlaps. Segment 4 ends at `00:24.863145`, before segment 5 starts at
`00:24.900`, correcting the source-window overlap of approximately 50 ms.

## Necessary wording changes

Four lines were shortened only after measured synthesis showed that the
requested wording could not fit its audited visual window at a natural pace.
The full requested wording remains recorded in the JSON timing manifest.

1. Proposition: `Transcripta. Approve. Deliver. Verify.`
   - The full lockup measured `4.365351 s` against `2.583 s` available.
2. Confirmation: `Confirmed.`
   - `Request confirmed.` measured `1.056508 s` against `1.050 s` available.
3. TapeOut: `TapeOut checks certification, payment, recipient authorization and validity. Failure stops delivery.`
   - The requested line measured `7.163356 s` against `5.933 s` available.
4. Continuity: `Previously certified transcripts can remain accessible during university outages.`
   - The requested line measured `5.201270 s` against `5.050 s` available.

## Validation

- Narration track duration: `154.934 s`
- Rehearsal video duration: `154.934 s`
- Video stream: H.264, `1920×1080`, `30 fps`
- Audio stream: mono AAC, `48 kHz`
- Elementary video-stream MD5 matches the silent master: `99b1e3b1473c31ce4bae922b9d7fb3f4`
- Window overruns: `0`
- Audio overlaps: `0`
- Background music: `false`
- Sound effects: `false`

## Ecosystem counter defect

The approved silent master visibly ends the ecosystem animation at `299,999`
for the TapeOut evaluation counter. The intended modeled value is `300,000`:

`100,000 delivery authorizations × 3 TapeOut evaluations = 300,000 potential evaluations`

The discrepancy is a presentation-rendering artifact. The final captured
ecosystem frame is sampled one increment before the animated counter reaches
its terminal value as the scene cuts to the closing frame. It is not an
arithmetic error or a modeled activity value of `299,999`.

Before final export, the presentation should be re-rendered so the counter
reaches and holds `300,000` before the transition. This rehearsal intentionally
does not change or re-render the presentation.
