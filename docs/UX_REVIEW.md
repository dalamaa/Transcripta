# Product and judge-access review

> **Dated review archive.** Its earlier public-wallet findings describe the revision reviewed on December 1. The approved local /try candidate now provides a tab-isolated guided journey, browser PDF integrity exercise, read-only TapeOut evaluation and historical 13-event audit; public deployment is still pending. See [JUDGE_GUIDE.md](JUDGE_GUIDE.md).

Review date: 2026-12-01. The review used the deployed public site health check, the current Next.js source, the public deployment manifest and the recorded browser evidence. No new transaction was sent.

Release-candidate update, 2026-12-04: The submission candidate makes the public product tour wallet-free and read-only, hides local outage/tamper controls, and closes public mutation APIs. Findings below describe the earlier deployed revision. See [SUBMISSION_RELEASE_CANDIDATE.md](SUBMISSION_RELEASE_CANDIDATE.md) for the current candidate boundary.

## Overall assessment

The customer-facing path is recognizable: a graduate requests a delivery, institutional staff approve a record, and a recipient verifies it. The landing page now states the product promise and Nigeria context above the fold. The technical route is deliberately separate from academic workflows.

## Findings

### Medium: public writes require privileged wallets

The public portal correctly requires an injected wallet and chain-196 configuration for writes. A judge without the demonstration wallets cannot repeat issuance and approvals interactively. This is an access constraint, not a hidden bypass.

Smallest useful response: use the read-only judge path, public receipts and the fictional verification evidence. Do not expose administrator credentials or bypass recipient encryption.

### Medium: recipient verification depends on enrolled browser identity

The reference alone does not decrypt the document. A judge who opens the reference in a fresh browser should see the honest identity/key limitation rather than a false success. The public browser proof was run in the enrolled browser and a wrong-recipient browser was rejected.

Smallest useful response: demonstrate with the prepared evidence and explain the enrollment boundary. A production version needs a deliberate recipient identity recovery or portable key-enrollment flow.

### Low: developer workspace exposes local terminology

The `/developers` route labels the local outage and tamper controls as technical demonstrations. It is linked as developer notes, not placed in the academic user navigation. This is appropriate for judges and should remain out of the ordinary portal flow.

## Strengths to preserve

- The public landing page leads with “Your transcript. Without the wait.” and a direct university/graduate/recipient split.
- The portal shows ordered approval state, pending roles, record version and activity history.
- Verification explains that the relay returns ciphertext and that the private key stays in the recipient browser.
- Public mode shows X Layer and provides explorer links after confirmed writes.
- Failure states cover invalid academic data, unauthorized approval, out-of-order approval, payment/policy failure, tampering and revocation.

## Verification performed

- Public HTTPS health check returned HTTP 200 through Cloudflare on 2026-12-01.
- The frontend production build passed after the presentation copy change.
- Existing browser evidence passed normal verification, outage-mode verification and wrong-recipient rejection.
- Existing Solidity regression evidence is 47/47 tests passed with the opt-in X Layer tests enabled.
- Desktop and mobile screenshots were captured from the hosted page after deployment and reviewed for hierarchy, wrapping, controls and overflow. The portal's responsive CSS and existing browser workflow were also inspected.

## Unverified or intentionally unresolved

- No production claim is made for screen-reader conformance, institution onboarding at scale, key recovery, geographic storage failover or TapeRelay.
- The public X Layer RPC does not expose `debug_traceTransaction`, so no opcode-level trace is presented.
