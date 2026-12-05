# Submission release candidate boundaries

This document describes the candidate prepared from the frozen video commit. It is not a deployment record. The public site and repository change only after explicit approval and release.

The subsequently approved local candidate also contains the guided `/try` route. The visitor acts on one fictional Selene request in tab-isolated `sessionStorage`; payment, issuer processing and delivery are modeled, browser PDF hashing is real, and the official TapeOut condition exercise uses live read-only `eth_call`. Its 13-event audit is historical mainnet evidence for a different fictional record. The current public host still serves the older read-only tour. The [final approved video](https://youtu.be/jkam7JhtDHY) is uploaded; its local source and checksum remain frozen.

| Surface | What it demonstrates | Boundary |
|---|---|---|
| Public institution and graduate portals | Refined dashboards, academic records, requests, exceptions, delivery history and illustrative revenue | Fictional browser data, read-only; no payment, delivery or on-chain receipt is created |
| Public recipient and verification routes | Notification layout and the implemented recipient authorization and integrity checks | Fictional notification opens the verification entry point, not a success result; historical mainnet delivery is evidence-only here because the enrolled key is private and the newer verifier expects the newer vault interface |
| X Layer mainnet evidence | Existing credential, correction, ordered approvals, paid delivery and official TapeOut circuit 47 evaluation | Actual historical transactions on the existing vault, linked in `TECHNICAL_EVIDENCE.md` |
| Complete local demonstration | Imported-record certification, paid request preservation, destination correction, queue recovery, recipient-bound encrypted delivery and verification | Newer CredentialVault deployed only on a local Anvil fork; local test balances and fictional records |
| Production roadmap | Managed institutional identities, real SIS and payment rails, operational recovery and scaling | Not represented as current live functionality |

The official TapeOut delivery policy is mandatory in both vault architectures. The vault evaluates fact-derived delivery inputs through the official processor adapter. A policy denial or unavailable processor reverts authorization; the code does not substitute a successful response. `test/CredentialVault.t.sol` covers denial and processor failure, and `docs/TECHNICAL_EVIDENCE.md` records the actual circuit 47 event. Local encrypted replicas are Transcripta demonstration infrastructure, not official TapeRelay.

The public release uses `NEXT_PUBLIC_NETWORK_MODE=mainnet` and `NEXT_PUBLIC_SUBMISSION_PREVIEW=1`. The preview flag is a browser presentation choice; the server independently refuses production relay POSTs, local queue and identity requests, local signing, and administrator sessions. The `/admin` page returns 404. The Docker build context excludes `private/`, environment files, keys, wallets, local data, build output and secrets. Public relay GET returns only ciphertext and still requires recipient-bound decryption plus chain validation before a transcript is shown.

Existing mainnet contracts, evidence and release tags are preserved. No new contract deployment or blockchain transaction is needed for this read-only release. The approved video's **source file** remains private in the repository workspace; the [public uploaded video](https://youtu.be/jkam7JhtDHY) is frozen. Its checksum is in `FINAL_TRANSCRIPTA_VIDEO_APPROVAL.md`.

## Reproduce the complete local workflow

Install Node.js 22.12+, Foundry/Anvil and dependencies. Use a public X Layer RPC, local throwaway accounts and no production keys:

```bash
npm ci --prefix frontend
forge build
node experiments/start-local-demo.mjs
```

The launcher starts a mainnet fork, deploys the local vault and compatible processor, starts two local encrypted replicas and launches the Next.js UI. Explore `/demo`, `/institution`, `/graduate`, `/recipient` and `/verify`. Run `forge test` for contract regression coverage. The local fork does not submit mainnet transactions.

## Release and rollback gate

Before deployment, make a dated backup of `/opt/transcripta-data/relay-a` and `relay-b`, record the current checkout revision and Docker image ID, and check free disk space. Build the approved commit from a public branch on the existing VPS with the production environment file. Check health, routes and API denials before and after switching the service. Retain the previous image and checkout for rollback. No backup, push or deployment has been performed by preparing this candidate.
