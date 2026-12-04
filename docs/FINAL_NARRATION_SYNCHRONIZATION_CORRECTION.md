# Final narration synchronization correction

This is a separate audiovisual synchronization pass over the existing narrated
master. It does not call ElevenLabs, regenerate audio, rewrite narration, or
modify the application or browser recording.

## Outputs

- Source silent master: `private/transcripta-final-voice-preparation/transcripta-phase4-final-voice-preparation-silent-preview-corrected.mp4`
- Previous narrated master: preserved unchanged at `private/transcripta-final-voice-preparation/elevenlabs-premade-v4/transcripta-phase4-final-voice-preparation-final-narrated.mp4`
- Corrected narrated master: `private/transcripta-final-voice-preparation/elevenlabs-premade-v4/transcripta-phase4-final-voice-preparation-final-narrated-synchronized.mp4`
- Machine-readable report: `private/transcripta-final-voice-preparation/elevenlabs-premade-v4/synchronization-report.json`

Final duration is `165.400 seconds`, below the 180-second limit.

## Synchronization method

Phrase boundaries were measured from the cached Eric / `eleven_v4` MP3s with
local silence analysis. Visual anchors were audited from rendered frames of the
corrected output, including the genuine browser walkthrough, problem
photographs, diagrams, calculator states and ecosystem counters.

The pass applies only targeted adjustments:

- Four visual holds preserve readable evidence at the payment confirmation,
  TapeOut policy, X Layer integrity and institutional-adoption transitions.
- Segment 02 keeps its generated waveform unchanged but extends the existing
  pause before “Unreliable infrastructure” by `2.500 seconds`, aligning that
  phrase with the rendered `503 Service Unavailable` photograph.
- Segment 03 begins at the first stable dedicated Transcripta reveal, so the
  spoken brand name and tagline are on the brand screen.
- The graduate portal is visible before “Meet Selene.”
- The exact `250,000` and `300,000` ecosystem counters are held before the
  closing transition.

## Audited anchors

| Output time | Visual event | Spoken anchor |
|---:|---|---|
| 00:12.850 | Corruption and revenue leakage photograph | “Unofficial charges” |
| 00:19.000 | `503 Service Unavailable` photograph | “Unreliable infrastructure” |
| 00:24.150 | Stable dedicated Transcripta reveal | “Transcripta” |
| 00:28.000 | Graduate portal stable | “Meet Selene” |
| 00:49.450 | Successful payment confirmation visible | Benefit cadence begins after payment resolves |
| 00:55.950 | Payment confirmation held | “Confirmed” |
| 00:56.500 | Request-received state visible | “track her request” |
| 01:26.000 | TapeOut policy diagram visible | “TapeOut checks” |
| 01:31.500 | X Layer integrity scene visible | “X Layer anchors” |
| 01:40.500 | Service-continuity scene visible | “university outages” |
| 01:46.600 | Institutional adoption scene visible | “Universities keep their systems” |
| 01:52.500 | Historical X Layer evidence visible | “X Layer mainnet” |
| 02:01.800 | Managed SaaS scene visible | “Transcripta manages the infrastructure” |
| 02:20.000 | Calculator displays `₦1,500,000,000` and 10 universities | “one point five billion naira” |
| 02:37.800 | Exact counters hold at `250,000` and `300,000` | Silent visual read hold |
| 02:38.400 | Closing brand screen begins | “Transcripta” |

The timestamps above use `MM:SS.sss` notation; the report stores them as output
seconds. The technical, commercial and closing scenes were checked as a
sequence rather than only for non-overlapping audio.

## Validation

- All cached narration files reused; no ElevenLabs generation or credits used.
- No audio segment overlaps.
- Video: H.264, `1920×1080`, `30 fps`.
- Audio: one AAC voice track, `44.1 kHz` stereo; no music or sound-effects
  streams.
- Payment confirmation is visible before and during “Confirmed.”
- The exact final counters are visible before the closing brand screen.
- Closing brand screen remains visible through the end of the corrected video.

Reproduce locally with:

```bash
python3 scripts/synchronize_final_narration.py
```
