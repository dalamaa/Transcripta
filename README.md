# Transcripta MVP

Transcripta — “Your transcript. Without the wait.” — is a zero-budget hackathon MVP for one-time institutional credential approval followed by recipient-specific, paid transcript delivery. The product uses fictional academic records only.

## Scope freeze

The customer workflow is frozen at:

1. Registry creates a transcript commitment.
2. HOD, Dean and Registrar approve in order.
3. Graduate pays for a destination-specific authorization.
4. The recipient browser retrieves encrypted ciphertext, unwraps it with its enrolled P-256 identity, and verifies the document against CredentialVault.

## Start the local demo

Prerequisites: Node.js 22.12+, Foundry/Anvil, and the repository dependencies.

```bash
FNM_DIR=/private/tmp/transcripta-fnm fnm exec --using 22.12.0 npm install --prefix frontend
forge build --use /opt/homebrew/bin/solc
FNM_DIR=/private/tmp/transcripta-fnm fnm exec --using 22.12.0 node experiments/start-local-demo.mjs
```

Before starting, export a throwaway local-only BIP-39 mnemonic in your shell as `LOCAL_DEMO_MNEMONIC`. It is intentionally not stored in this repository, browser public configuration, or deployment logs. Open [http://localhost:3000](http://localhost:3000). The startup script forks X Layer mainnet locally, deploys the independent TAP-02-compatible factory/processor, tapes out the academic approval netlist with the standard `tapeout()` entry point, deploys CredentialVault, and starts Next.js with the resulting addresses. Press Ctrl-C to stop both child processes.

If Anvil and Next are already running, use the existing environment values instead of starting a second demo.

## Test commands

```bash
forge test --use /opt/homebrew/bin/solc --fuzz-runs 128
FNM_DIR=/private/tmp/transcripta-fnm fnm exec --using 22.12.0 npm run build --prefix frontend
FNM_DIR=/private/tmp/transcripta-fnm fnm exec --using 22.12.0 node experiments/browser-customer-workflow.mjs
```

The browser script covers transcript creation, unauthorized approval, ordered approvals, payment, URL key absence, retrieval, outage mode, tamper rejection and revocation rejection. `experiments/recipient-key-proof.mjs` runs the same reference in a fresh browser profile and proves that a different recipient key is rejected.

For an authenticated-encryption check against an approved local reference:

```bash
VERIFIGATE_REFERENCE=0x... node experiments/tamper-ciphertext-proof.mjs
```

## Architecture and evidence

- [Architecture diagram](docs/ARCHITECTURE.md)
- [Technical evidence and exact traces](docs/TECHNICAL_EVIDENCE.md)
- [TapeOut-first architecture decision](docs/TAPEOUT_FIRST_ARCHITECTURE.md)
- [TapeOut unique-capability audit](docs/TAPEOUT_UNIQUE_CAPABILITIES.md)
- [Three-minute demo script](docs/DEMO_SCRIPT.md)
- [Public X Layer deployment preparation and cost evidence](docs/PUBLIC_DEPLOYMENT.md)

Public browser-mode configuration and the wallet funding split are documented
in [the public deployment guide](docs/PUBLIC_DEPLOYMENT.md). The frontend uses
wallet injection only in public mode; the local Anvil mnemonic is supplied by
the local demo launcher and is not embedded in the public configuration.

## Security boundary

The delivery URL contains only a CredentialVault authorization reference. The document key is wrapped with an ephemeral ECDH P-256 key exchange for the recipient identity. The recipient private key is a non-extractable Web Crypto key stored in browser IndexedDB. The relay receives ciphertext, public metadata and the ephemeral public key; it does not receive the private key.

This is a hackathon browser-identity implementation, not a production wallet or institutional PKI. A separate real recipient device needs a deliberate key-enrollment/import flow, which is not included in the frozen MVP. XSS or a compromised recipient browser can access the active document. A PDF already downloaded can be copied and cannot be revoked. A key disclosed before this hardening may still unlock a legacy bearer envelope if that legacy ciphertext was retained; clear old local relay objects before a clean demo.

## Honest TapeOut boundary

The public delivery transaction calls Transcripta’s `VerifiGateTapeOutAdapter`, whose immutable wiring points to official X Layer processor `0x69F...62cA`, circuit `47`. `CredentialVault` derives the four policy bits from authenticated approval, exact payment, recipient/destination/key binding, and the current non-revoked version; the adapter evaluates the official circuit three times to compose a four-input AND, and the vault fails closed if that gate is absent, reverts, or denies. The public delivery emitted `DeliveryPolicyEvaluated` with fact-derived input `0x0f` and `allowed=true`.

The sequential approval path uses the separately deployed independent TAP-02-compatible processor at `0x3E13...1d47`, circuit `2`, with a registered REF wrapper over the academic NAND/LATCH netlist. It is clearly separate from official TapeOut infrastructure and is not represented as an official processor. The complete public workflow is documented in [the public evidence record](docs/TECHNICAL_EVIDENCE.md). The encrypted storage used here is Transcripta’s independent replicated local service; no official TapeRelay object is claimed.

## Submission readiness

The public MVP now has an actual X Layer mainnet deployment, a fictional credential with ordered approvals, an official circuit-47 delivery decision, a paid delivery authorization, and browser retrieval from the hosted encrypted replicas. It still does not claim official TapeRelay integration, geographically distributed storage, or production-grade recipient key recovery. See the [official Build X Series page](https://web3.okx.com/xlayer/build-x-series) and [official X Layer RPC documentation](https://web3.okx.com/onchainos/dev-docs/xlayer/developer/rpc-endpoints/rpc-endpoints) for submission requirements and current event rules.
