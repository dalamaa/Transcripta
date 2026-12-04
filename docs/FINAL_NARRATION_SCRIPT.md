# Transcripta narration rehearsal script

## Production status

- Master video: `private/transcripta-phase4-final-amendments-silent-preview.mp4`
- Master duration: `154.934 seconds` at `1920×1080`, `30 fps`
- Rehearsal video: `private/transcripta-narration-rehearsal/transcripta-phase4-final-amendments-narrated-rehearsal.mp4`
- Individual segments and timing manifest: `private/transcripta-narration-rehearsal/`
- Production tool: `scripts/build_narration_rehearsal.py`
- Delivery: temporary local macOS TTS rehearsal only; no ElevenLabs audio, paid service, background music or sound effects
- Silent master: preserved without modification

The supplied revised narration is used verbatim. The timestamps in the brief are treated as approximate narration windows. The rehearsal uses the precise scene boundaries from the approved master where the spoken segment fits. Where a segment runs longer than its nominal window, the next segment begins after a short natural pause rather than accelerating or rewriting the narration.

## Voice and delivery

- Voice: `Daniel`, installed macOS voice, `en_GB`
- Speech rate: `165 wpm`
- Delivery: clear, professional, warm and conversational; serious during the problem scenes and more confident after Transcripta is introduced
- Accent limitation: no Nigerian English voice was installed on this Mac. Daniel is therefore used only for zero-cost rehearsal; the final recording can use a human narrator or approved ElevenLabs voice after this rehearsal is approved.
- Pronunciation: the source text uses the requested spellings `Transcripta`, `TapeOut`, `X Layer`, `Web3`, `Selene` and `naira`; the generated segment files are the pronunciation reference for review.
- Silence: the closing visual from `02:32–02:34.934` has no narration.

## Timestamped narration

### 00:00–00:11 | The human cost

> Imagine losing a scholarship abroad, not because you lack the qualifications, but because your university couldn't or wouldn't deliver your transcript on time.

### 00:11–00:23 | The underlying problems

> Weeks of waiting. Endless follow-ups. Exorbitant unofficial charges. Graduates lose opportunities, universities lose revenue, and manual processes leave academic records vulnerable to errors and deliberate manipulation.

### 00:23–00:28 | Introducing Transcripta

> Introducing Transcripta. Approve once. Deliver on demand. Verify independently.

### 00:28–00:38 | Graduate experience

> Meet Selene, a graduate requesting her transcript for international admission. She simply provides her details and selects her destination.

### 00:38–00:46 | Payment

> She reviews her request and completes payment. No repeated visits to the university. No endless follow-ups.

### 00:46–00:52 | Institutional automation

> Transcripta locates her certified record and automatically authorizes its delivery.

### 00:52–00:57 | Recipient experience

> The receiving institution can securely access and independently verify her official transcript.

### 00:57–01:10 | The fundamental difference

> Why repeatedly process an academic record that has already been approved? Transcripta allows universities to reuse certified records, reducing administrative work, human errors and opportunities for unofficial intervention.

### 01:10–01:24 | Why TapeOut

> Every release must pass TapeOut. Is the record certified? Is payment confirmed? Is the recipient authorized? Is the record still valid? If the policy fails, delivery stops.

### 01:24–01:38 | Why X Layer

> X Layer makes critical transactions and record changes independently verifiable. Records can be corrected, but history cannot simply be erased. We've successfully demonstrated TapeOut-powered execution on X Layer mainnet.

### 01:38–01:49 | Infrastructure continuity

> Even when university record systems go offline, previously certified and securely preserved transcripts can remain accessible through Transcripta.

### 01:49–02:06 | Easy adoption

> Powered by TapeOut and X Layer, without the complexity. Our managed platform is designed for non-Web3 users. Universities retain their identity, academic authority and pricing. We start with institutional pilots and expand progressively.

### 02:06–02:20 | Commercial opportunity

> Just ten universities could generate one point five billion naira in annual transcript payments under our illustrative model, creating recurring commercial opportunities for universities and Transcripta.

### 02:20–02:32 | Ecosystem value and closing

> That's potentially two hundred and fifty thousand X Layer transactions and three hundred thousand TapeOut evaluations. Transcripta. Your transcript, without the wait. Starting with Nigeria. Built for the world.

### 02:32–02:34.934 | Closing visual

No narration. The final visual remains on screen.

## Measured rehearsal timing

Audio is placed at the precise master boundary unless the preceding segment has not finished. A `180 ms` minimum gap is maintained between segments. `Requested window overrun` means the verbatim segment is longer than the nominal master scene window; it is reported rather than hidden.

| Segment | Master window | Actual start | Duration | Actual end | Placement |
|---|---:|---:|---:|---:|---|
| 01 human cost | 00:00.000–00:11.175 | 00:00.000 | 8.812s | 00:08.812 | scene boundary |
| 02 underlying problems | 00:11.175–00:22.825 | 00:11.175 | 13.886s | 00:25.061 | overrun: 2.236s |
| 03 introducing Transcripta | 00:22.825–00:28.300 | 00:25.241 | 6.130s | 00:31.371 | shifted: 2.416s |
| 04 graduate experience | 00:28.300–00:38.050 | 00:31.551 | 8.382s | 00:39.933 | shifted: 3.251s |
| 05 payment | 00:38.050–00:46.375 | 00:40.113 | 6.548s | 00:46.661 | shifted: 2.063s |
| 06 institutional automation | 00:46.375–00:51.850 | 00:46.841 | 5.120s | 00:51.961 | shifted: 0.466s |
| 07 recipient experience | 00:51.850–00:57.325 | 00:52.141 | 5.538s | 00:57.679 | overrun: 0.063s |
| 08 fundamental difference | 00:57.325–01:10.400 | 00:57.859 | 13.653s | 01:11.512 | overrun: 0.578s; shifted: 0.534s |
| 09 why TapeOut | 01:10.400–01:23.950 | 01:11.692 | 11.877s | 01:23.569 | shifted: 1.292s |
| 10 why X Layer | 01:23.950–01:38.450 | 01:23.950 | 13.793s | 01:37.743 | scene boundary |
| 11 infrastructure continuity | 01:38.450–01:48.600 | 01:38.450 | 8.986s | 01:47.436 | scene boundary |
| 12 easy adoption | 01:48.600–02:06.425 | 01:48.600 | 15.430s | 02:04.030 | scene boundary |
| 13 commercial opportunity | 02:06.425–02:19.975 | 02:06.425 | 11.471s | 02:17.896 | scene boundary |
| 14 ecosystem value and closing | 02:19.975–02:32.100 | 02:19.975 | 13.003s | 02:32.978 | overrun: 0.878s |

### Timing findings

- All 14 requested segments were generated and decoded successfully.
- No segments overlap after placement; the minimum measured separation is `0.180 seconds`.
- Five nominal windows are too short for the verbatim delivery at 165 wpm: segments 02, 03, 07, 08 and 14. The recorded overrun values are in the table and private JSON manifest.
- The final narrated rehearsal and the 48 kHz narration track both measure `154.934 seconds`.
- The narration track peak is `−0.9 dB`; no clipping was reported by the level check.
- The final `02:32–02:34.934` closing interval is silent.
- The video remains `1920×1080`, `30 fps`, and retains the approved video stream without re-encoding.

## Technical accuracy boundaries retained

The visuals remain unchanged and continue to distinguish the locally validated product walkthrough and local test payments from historical X Layer mainnet execution; illustrative commercial projections from actual revenue; projected X Layer transactions from TapeOut circuit evaluations; and current implemented capabilities from the intended production SaaS adoption model.

## Reproduction

From the repository root on macOS, run:

```bash
python3 scripts/build_narration_rehearsal.py
```

The tool uses only the installed `say`, `ffmpeg` and `ffprobe` commands. It writes generated audio, the timing manifest and the narrated MP4 only under the ignored `private/transcripta-narration-rehearsal/` directory. It never overwrites the approved silent master.
