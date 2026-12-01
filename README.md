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

The native X Layer processor and circuit `47` are called by Transcripta’s configured `VerifiGateTapeOutAdapter` during local `requestDelivery()` transactions. `CredentialVault` derives the four policy bits from authenticated approval, exact payment, recipient/destination/key binding, and the current non-revoked version; the adapter evaluates the existing circuit three times to compose a four-input AND, and the vault fails closed if that gate is absent, reverts, or denies. The sequential approval path calls the independently implemented TAP-02-compatible processor deployed inside the local fork; it stores and evaluates the registered 117-byte academic netlist with genuine NAND/LATCH semantics and reuses it through a REF wrapper. That processor is clearly separate from the official TapeOut factory and is not claimed as an official X Layer deployment. No public Transcripta transaction or TapeRelay object is claimed.

## Submission readiness

The current submission can honestly show a working local MVP, native TapeOut NAND evidence, exact local contract traces and the hybrid limitation. It cannot honestly claim a custom native LATCH deployment, TapeRelay storage, or a public X Layer application deployment. See the [official Build X Series page](https://web3.okx.com/xlayer/build-x-series) and [official X Layer RPC documentation](https://web3.okx.com/onchainos/dev-docs/xlayer/developer/rpc-endpoints/rpc-endpoints) before submission. The event page says projects must use TapeOut circuits, contracts or on-chain data on X Layer and provide relevant addresses; it also says a project need not deploy its own processor. Confirm the event form, deadline, testnet/public-deployment requirement and any social/account requirements before submission.
