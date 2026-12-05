# Final Transcripta hackathon video approval

**Status:** Approved by the user and frozen. Approval recorded on 2026-12-05 (America/Chicago). This record supersedes the earlier video selection in [FINAL_STORYTELLING_APPROVAL.md](FINAL_STORYTELLING_APPROVAL.md); that earlier file and its video remain preserved.

The user explicitly stated: “I have personally reviewed the final narrated candidate and approve it as the final Transcripta hackathon demonstration video.”

## Frozen local file

| Property | Final value |
| --- | --- |
| Repository path | `private/phase3-evidence-review/transcripta-final-narrated-candidate.mp4` |
| Duration | `179.200000` seconds (`02:59.200`), measured with `ffprobe` |
| File size | `12,363,713` bytes |
| SHA-256 | `0de7c9bea720d32455eb08062047bf2f92149d76b592fbdf0c2975443f522681` |
| Picture | H.264, 1920 × 1080, 30 fps, 5,376 frames |
| Sound | AAC, 48 kHz mono narration; no music or sound effects |

The SHA-256 identifies the approved bytes. Run `python scripts/verify_final_transcripta_video.py` to verify the local file without altering it. No public video URL or submission update is recorded by this approval.

## Narration and validation record

- [Final narration script](FINAL_TRANSCRIPTA_NARRATION_SCRIPT.md): 19 reused approved Eric clips and six newly generated approved lines. The tracked copy is byte-identical to the local final script (SHA-256 `85b8249a41893ad29c13d3537193ea8c12631cb0dc88d0a797e2d9fb2a1d1a27`).
- [Actual timing manifest](FINAL_TRANSCRIPTA_TIMING_MANIFEST.json): exact clip starts, measured durations, source clip checksums and visual scene windows. This tracked copy uses repository-relative paths and omits private account usage. The complete local manifest remains at `private/phase3-evidence-review/final-actual-narration-timing-manifest.json` (SHA-256 `8b5c7cedcce442ae8633d74d489a6f3cbb27c9de27dd7b14bafc692b5e472e40`).
- [Validation results](FINAL_TRANSCRIPTA_VALIDATION.json): full audio/video decode, real-time headless playback, reviewed scene frames, picture comparison and deliberate pause checks. This tracked copy omits private account usage. The complete local report remains at `private/phase3-evidence-review/final-candidate-validation-report.json` (SHA-256 `e6d76618554980de19909478903d69a511cd2c3015ff061e609431cc9cb0a3f2`).

The candidate passed full decode and a 179.2-second headless playback pass. The original picture matched the approved silent master at SSIM 0.999387 before the calculator hold and 0.999337 after it. The settled ecosystem totals remain visible for about 5.6 seconds. The earlier automated review could not make a subjective listening judgment because the workspace has no audio output device; the user's personal viewing and listening review supplies that final approval.

## Preserved earlier versions

| Local file | SHA-256 |
| --- | --- |
| `private/transcripta-final-storytelling-alternative.mp4` | `f16b699fed77b579f93bbd85586c374adf03a5915f04d11de8dea91bca7f3d7f` |
| `private/phase3-evidence-review/transcripta-integrated-silent-preview.mp4` | `8f8694c5f0ee8bc5f0f1cc54b30c885b599458d1767240a569f4c034c7e5c92b` |
| `private/phase3-evidence-review/transcripta-final-mainnet-delivery-silent-preview.mp4` | `b21b2fd3886577e82f7252f5baadebf98c516bdefc2a80fa8ec918f6128bd8e7` |

All previous approved versions, silent masters, source footage and audio assets remain in ignored `private/` storage. This documentation commit contains no video, audio, credential, environment file or sensitive runtime state. It does not regenerate narration, upload a video, submit the hackathon entry, deploy, broadcast a transaction or push to a remote.
