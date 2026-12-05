# Transcripta architecture

Transcripta starts after the university's own academic approval. The refined vault can register a record, certify an imported previously approved package, preserve a paid request, and authorize delivery once eligibility is met. There is no mandatory HOD/Dean/Registrar sequence in the refined product. The old mainnet vault had that sequence; its December 1 events are historical evidence only.

```mermaid
flowchart LR
  UI[Graduate / institution / recipient UI] --> VAULT[CredentialVault]
  WORKER[Local request worker and exception queue] --> VAULT
  VAULT --> ADAPTER[Mandatory delivery policy adapter]
  ADAPTER --> OFFICIAL[Official X Layer TapeOut processor circuit 47]
  UI --> RELAY[Ciphertext relay: two processes on one VPS]
  UI --> BROWSER[Recipient browser hash and authorization checks]
  BROWSER --> VAULT
  BROWSER --> RELAY
```

The vault derives four eligibility facts from authenticated state: approved/certified record, exact payment, recipient/destination/key binding, and current non-revoked version. The adapter evaluates official circuit 47 three times to compose the four-input AND. Rejection or processor failure blocks authorization. The older academic approval path uses a separate independent TAP-02-compatible processor, circuits 1 and 2; that processor is not official TapeOut.

The complete refined write path is validated on a disposable X Layer Anvil fork. The deployed mainnet vault is older and does not expose imported certification, durable paid requests or destination correction. The current public application denies writes. The local /try candidate is tab-isolated: payment, issuer processing and delivery are modeled; PDF hashing is browser-local; policy checks are live read-only X Layer calls; its audit is historical mainnet evidence from a different fictional record.

The encrypted relay stores ciphertext in two processes on one VPS, not geographically distributed storage or official TapeRelay. Previously preserved authorized records can be verified during an optional university record-service outage if Transcripta storage, app, chain and recipient identity remain available. [README](../README.md) · [technical evidence](TECHNICAL_EVIDENCE.md) · [release boundaries](SUBMISSION_RELEASE_CANDIDATE.md).
