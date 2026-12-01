# Transcripta MVP architecture

```mermaid
flowchart LR
  UI[Next.js customer UI\nfictional records only]
  Vault[CredentialVault\nlocal Anvil deployment]
  Latch[TapeOutCompatibleProcessor\nregistered TAP-02 academic circuit]
  Policy[VerifiGateTapeOutAdapter\nmandatory delivery policy gate]
  Native[Live X Layer processor\n0x69F6…62cA / circuit 47]
  Relay[Encrypted relay adapter\nNext API / two local nodes]
  Uni[Optional university record service\nseparate process :3010]
  Recipient[Recipient browser\nP-256 private key in IndexedDB]
  Chain[X Layer mainnet fork\nAnvil :8545]

  UI -->|createCredential / approve / requestDelivery| Vault
  Vault -->|step() on each approval| Latch
  Vault -->|fact-derived policy byte\ninside each delivery tx| Policy
  Policy -->|three native eval calls| Native
  Vault --> Chain
  UI -->|ciphertext only| Relay
  UI -. optional issuer dependency .-> Uni
  Recipient -->|reference only| Relay
  Recipient -->|read state, hash, authorization| Chain
  Recipient -->|ECDH unwrap + AES-GCM decrypt| Recipient
```

The optional university-record service is not on the recipient verification path. Stopping it does not stop the encrypted relay or the chain. In local development, the sequential approval path uses a genuine TAP-02-compatible processor contract and a registered public netlist; it is not `LocalTapeOutSimulator`. That processor is an independent implementation and is not represented as an official X Layer deployment. The native combinational delivery processor remains a separate mandatory gate: `requestDelivery()` derives one input bit each from approval state, exact payment, recipient/destination/key binding, and the current non-revoked credential version. It then calls the adapter, which invokes the forked official X Layer processor three times and fails closed on any non-`0x01` result. Removing the configured policy gate makes delivery fail rather than silently falling back to Solidity-only authorization.
