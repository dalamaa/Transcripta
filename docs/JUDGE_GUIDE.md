# Independent judge guide

[Public application](https://transcripta.penipex.com/) · [Guided interactive demo](https://transcripta.penipex.com/try) · [Final demo video](https://youtu.be/jkam7JhtDHY) · [Source](https://github.com/dalamaa/Transcripta). No wallet, OKB or registration is required to inspect the public site or receipts.

## Product path

Open the [public application](https://transcripta.penipex.com/) and select **Try the demo**, or go directly to [https://transcripta.penipex.com/try](https://transcripta.penipex.com/try). The connected journey guides visitors through fictional graduate Selene's record, destination, **“Demonstration payment — no real funds charged”**, issuing institution, receiving institution, browser PDF integrity check, historical mainnet correction and live read-only TapeOut evaluation. The visitor performs each action; state is isolated in the browser tab. Payment, delivery and notification are modeled. PDF byte hashing and official circuit `eth_call` reads are genuine. The deployed application commit is `9913aa04a63787df138bdc1f0cafde54ac0d52f1`.

## Mainnet proof path

The December 1, 2026 X Layer mainnet history (chain ID `196`) is from an **earlier vault** and a **different fictional record**. It is evidence, not the current product workflow.

| Component | Exact value |
| --- | --- |
| Earlier CredentialVault | `0xA0AF92b3dbd6C237ca71cD802Fb82Bb8DccBcAe9` |
| Official TapeOut processor / circuit | `0x69F663931209096037474d7C20402232E5C762cA` / `47` |
| Delivery adapter | `0x9ca1F3Cf0B89bb9354Be03D58Ba53Ef137451129` |
| Independent TAP-02-compatible processor / circuits | `0x3E13fCae01FF723856Fb25Dbea5c90400BF91d47` / `1`, `2` — not official |

Review [registration](https://www.oklink.com/x-layer/evm/tx/0x8794f058f32d2c7d4b08d9b4fd9b708901c67ad145af8e0f28d8685470b2fe10), [issuer correction](https://www.oklink.com/x-layer/evm/tx/0x503f0ddd1cc63e2307dcbf53d72c87e624872e9122755cea100129963ab5580e), [Registrar reapproval](https://www.oklink.com/x-layer/evm/tx/0x16b66265aa784860091274e96f1e287207707f331fe09e9ad91d38b2493b1064) and [paid delivery](https://www.oklink.com/x-layer/evm/tx/0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5). The delivery receipt emitted `DeliveryPolicyEvaluated(inputs=0x0f, allowed=true, expectedVersion=8, currentVersion=8)` and `DeliveryAuthorized`; its transaction carried `0.0001 OKB` and used `167,038` gas. Payment is transaction value, not a separate event.

[Technical evidence](TECHNICAL_EVIDENCE.md) lists receipts, costs and addresses. The [13-event decoded audit](../frontend/lib/mainnet-audit.ts) identifies emitted fields, actors, authority, timestamps and versions; old/new commitment comparison is reconstructed. The mainnet correction event contains **no reason or supporting evidence commitment**. The Registrar receipt was confirmed by two RPC endpoints at block `77346604`; OKLink availability is inconsistent for several hashes and its cause is unknown. Public RPC lacks an opcode trace; local fork traces show the three official processor calls.

## Current workflow and limits

Transcripta starts **after** a university's existing academic approval. The refined local vault supports certification of imported records, durable paid requests, destination correction and exception resumption. Those selectors are **not deployed** at the older mainnet address. Historical HOD/Dean/Registrar events are not current required steps. Public write APIs remain denied. No real customer, SIS integration, Naira settlement, production tenant isolation, official TapeRelay or geographic storage redundancy is claimed. [Capability matrix](../README.md#capability-and-production-roadmap) · [Release boundaries](SUBMISSION_RELEASE_CANDIDATE.md).
