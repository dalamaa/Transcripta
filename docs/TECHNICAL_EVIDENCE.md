# Technical evidence

This file records the actual X Layer mainnet run completed on 2026-12-01. All
academic data is fictional. Wallet secrets remain in encrypted local keystores
and are not part of this repository.

This is historical mainnet evidence from the existing vault, separate from the fictional browser records in the submission public tour. Imported-record certification and durable paid-request methods in the newer source vault are demonstrated on a local fork and are not deployed at the address below. See [SUBMISSION_RELEASE_CANDIDATE.md](SUBMISSION_RELEASE_CANDIDATE.md).

**Current-product interpretation (2026-12-05):** Transcripta starts after a university's existing academic approval. The December 1 HOD, Dean and Registrar events below reflect the earlier vault only. The approved guided /try journey is currently local, with modeled payment/delivery, genuine browser PDF hashing, live read-only official circuit calls, and a separate 13-event historical audit. [Final approved video](https://youtu.be/jkam7JhtDHY). The newer certification, durable request, destination update and exception-resumption path is locally validated, not mainnet deployed.

## Human-readable event audit

The [receipt-validated decoded timeline](../frontend/lib/mainnet-audit.ts) records 13 events from the earlier vault: deployment-time `InstitutionalWalletsUpdated`, `DeliveryPolicyConfigured`, `CredentialCreated`, three first-cycle `ApprovalRecorded` events, `CredentialCorrected`, three renewed `ApprovalRecorded` events, `RecipientKeyRegistered`, `DeliveryPolicyEvaluated` and `DeliveryAuthorized`. Each entry names its actor and authorization basis, timestamp, transaction, exact emitted parameters and version where the event has one. The timeline does **not** invent a payment event: 0.0001 OKB is transaction value and accrued vault state. Correction from original commitment `0x5bd146d983be28ff33b0542d37062c0dce96466cbe0104e770b1a90bf03e2a3d` to corrected commitment `0xa2719483b1228fbc14f8d4379c731465a81480b3a68ce4042ee94bd14df04a3c` is reconstructed from registration and correction logs. The correction emitted the new hash and version, **not** the prior hash, a correction reason or supporting-evidence commitment. No staff names or transcript contents were recorded on-chain.

The [Registrar reapproval transaction](https://www.oklink.com/x-layer/evm/tx/0x16b66265aa784860091274e96f1e287207707f331fe09e9ad91d38b2493b1064) was independently confirmed through two public X Layer RPC endpoints at block `77346604`, block hash `0xaccd17fc8652aa8f85e6ed6f492e69198f8f22ebca651dccd9a181f06a285e15`, timestamp 2026-12-01 09:00:40 UTC. OKLink lookup availability was inconsistent for several historical transactions; no cause has been established. An unavailable explorer view does not change the RPC receipt. The [paid delivery](https://www.oklink.com/x-layer/evm/tx/0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5) used 167,038 gas; at the documented gas price its network fee was `0.000003340760167038 OKB`, separate from the 0.0001 OKB application value.

The newer local contract additionally declares `CredentialCertified`, `PaidRequestRegistered`, `PaidRequestDestinationUpdated`, `PaidRequestConsumed`, `CertifierUpdated`, issuer/owner/institutional wallet changes, revocation and withdrawal events. These capabilities are documented as local code and tests only; **no mainnet receipt for them is claimed**. Event fields are in [CredentialVault.sol](../contracts/CredentialVault.sol). Neither the old nor current `CredentialCorrected` event includes a correction reason or supporting evidence hash; local certification separately emits an evidence commitment.

| Contract operation | Responsible actor and exact emitted event fields | Evidence boundary |
| --- | --- | --- |
| `createCredential` | Configured issuer; `CredentialCreated(credentialId, recipient, transcriptHash, version)` | Mainnet registration receipt; plaintext and decision basis off-chain |
| `approve` | Configured HOD/Dean/Registrar wallet; `ApprovalRecorded(credentialId, role, wallet, state, version)` | Mainnet **historical** only; the hash is reconstructed from other events |
| `correctCredential` | Configured issuer; `CredentialCorrected(credentialId, transcriptHash, version)` | Mainnet correction receipt; prior hash reconstructed; no reason or evidence hash in event |
| `certifyImportedCredential` | Configured certifier; `CredentialCertified(credentialId, evidenceHash, certifier, version)` | Refined local only; evidence hash commits to an off-chain package, not its contents |
| `registerPaidRequest` | Requesting wallet with exact value; `PaidRequestRegistered(requestId, requester, destination, amount)` | Refined local only; no credential version in this event |
| `updatePaidRequestDestination` | Same requester before consumption; `PaidRequestDestinationUpdated(requestId, previousDestination, destination)` | Refined local only; destination names off-chain |
| `requestDeliveryForPaidRequest` | Same requester; `DeliveryPolicyEvaluated(credentialId, inputs, allowed, expectedVersion, currentVersion)`, `DeliveryAuthorized(credentialId, recipient, destination, authorizationId, transcriptHash, credentialVersion, deliveryNonce)`, `PaidRequestConsumed(requestId, credentialId, authorizationId)` | Refined local only; no second payment |
| `requestDelivery` | Recorded recipient with exact transaction value; same policy and authorization events, without `PaidRequestConsumed` | Mainnet historical paid receipt; payment is transaction value, not its own log |
| `registerRecipientKey` | Recorded recipient; `RecipientKeyRegistered(credentialId, recipient, keyId, credentialVersion)` | Mainnet historical; private browser key off-chain |
| `revokeCredential` | Configured issuer; `CredentialRevokedRecord(credentialId, version)` | Contract capability; no receipt in the documented mainnet run |
| `setInstitutionalWallets`, `setIssuer`, `setCertifier` | Owner; `InstitutionalWalletsUpdated(hodWallet, deanWallet, registrarWallet)`, `IssuerUpdated(previousIssuer, newIssuer)`, `CertifierUpdated(previousCertifier, newCertifier)` | Deployment emitted wallet setup; other changes have no receipt in documented run; wallet event omits prior values |
| `transferOwnership`, `acceptOwnership`, `setDeliveryPolicy` | Owner initiates, pending owner accepts; `OwnershipTransferStarted(previousOwner, newOwner)`, `OwnershipTransferred(previousOwner, newOwner)`, `DeliveryPolicyConfigured(policy)` | Mainnet policy configuration receipt; no ownership-transfer receipt in documented run |
| `withdrawPayments` | Owner; `PaymentsWithdrawn(recipient, amount)` | Capability only; no withdrawal in documented run |

Event logs inherit the enclosing block timestamp. Only events that explicitly include a version expose it directly; other version or commitment associations must be reconstructed from surrounding logs and state. No event above proves the truth of source academic data, the human reason for a correction, receipt of a notification email or successful recipient download.

## Public X Layer mainnet execution

- Network: X Layer mainnet, chain ID `196`
- RPC: `https://xlayerrpc.okx.com`
- Fresh `eth_gasPrice`: `20,000,001 wei` (`0.020000001 gwei`)
- Public application: [transcripta.penipex.com](https://transcripta.penipex.com)
- Operator: `0xA133c85Fd2a9370b47EE00FE1f373153830b0596`
- Fictional credential: `0x4ee739878e0fe1a4cc0313450e0b125d557325223e115daf3f770f6989e0dbcc`
- Browser transcript hash: `0xa2719483b1228fbc14f8d4379c731465a81480b3a68ce4042ee94bd14df04a3c`
- Recipient key ID: `0x072fc95644d12718338c58e5aca2cf26f55bb1a513011545116db5f9c85efb0c`

| Deployed item | Address / identifier |
|---|---|
| Independent factory | `0x7430E66C296E5431E03f7965B39C661E62AdF68F` |
| Independent processor | `0x3E13fCae01FF723856Fb25Dbea5c90400BF91d47` |
| Academic base circuit | `1` |
| Academic REF wrapper | `2` |
| CredentialVault | `0xA0AF92b3dbd6C237ca71cD802Fb82Bb8DccBcAe9` |
| Official TapeOut adapter | `0x9ca1F3Cf0B89bb9354Be03D58Ba53Ef137451129` |
| Official TapeOut processor | `0x69F663931209096037474d7C20402232E5C762cA` |
| Official circuit | `47` |

All public receipts returned status `0x1`. The principal transaction hashes
are:

| Action | Transaction hash | Gas used |
|---|---|---:|
| HOD funding | `0xf7e3dd87442362be6c9576b9818bf96bf0138850ae4493180ca9771d86a545c3` | 21,000 |
| Dean funding | `0x421aecced0f3a7ff6763b1ed16722a3298e91d3caac19664c458e2981a8920c3` | 21,000 |
| Registrar funding | `0x98a75be0bc289e3e2ceffd0e438832d903e43e5e9bf569ee1a7872b921514608` | 21,000 |
| Graduate funding | `0x6ce2a32dbd91f785e642dab733614c13cd1dd6924ee033fdb27e7e9bb513473d` | 21,000 |
| Factory deployment | `0x3c46869209b6f66b61cb642aeb22f1e625810964f1d37ae1327304823cb3654c` | 2,728,049 |
| Processor creation | `0x45f85e765c23d389418ee751ecf1388b07831a9fbf7aca54c6a43ea69d159dab` | 2,304,684 |
| Base academic circuit | `0xc0e2bfbfd9d6e4bf2dd3e2288e291d60a4b818b49eac4ba1c3611ba43f88276e` | 262,051 |
| REF wrapper circuit | `0xf24105ede11f88ae4d351abd5bb7b9dd3280c5f725ab027d2a504413cfa0ae20` | 189,179 |
| CredentialVault deployment | `0x46298035b42195e55a5b227acd51af08b81abfb85db42a20e784d7420e01e3e0` | 1,814,987 |
| Official adapter deployment | `0x1f055c1c168aa34d4ee4a2046a66cc164fc7dde98b50e9769e81fae4d228bbd2` | 431,068 |
| Delivery policy configuration | `0x5b777795975f28b6477f4471731413c5589b436d0430083a5bc288126dbcc531` | 47,343 |
| Fictional credential creation | `0x8794f058f32d2c7d4b08d9b4fd9b708901c67ad145af8e0f28d8685470b2fe10` | 116,522 |
| Issuer correction to browser hash | `0x503f0ddd1cc63e2307dcbf53d72c87e624872e9122755cea100129963ab5580e` | 41,898 |
| HOD approval | `0xbcbea2fdd9e99fe1ead745e7ec67af88bd6498799a3931e45229aa13ff5f1a71` | 186,113 |
| Dean approval | `0xa1a27f2e917da620d235756cc98d28ad61b8b1e5bbbe285fbc0241d38e3ece64` | 188,301 |
| Registrar approval | `0x16b66265aa784860091274e96f1e287207707f331fe09e9ad91d38b2493b1064` | 190,515 |
| Recipient key registration | `0xa03169f5a885fc1ff77294ce4b5e31155b39b68dbc030a2854e1abedc22009ff` | 51,397 |
| Paid delivery authorization | `0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5` | 167,038 |

Explorer links: [factory deployment](https://www.oklink.com/xlayer/tx/0x3c46869209b6f66b61cb642aeb22f1e625810964f1d37ae1327304823cb3654c),
[CredentialVault deployment](https://www.oklink.com/xlayer/tx/0x46298035b42195e55a5b227acd51af08b81abfb85db42a20e784d7420e01e3e0),
[issuer correction](https://www.oklink.com/xlayer/tx/0x503f0ddd1cc63e2307dcbf53d72c87e624872e9122755cea100129963ab5580e),
[HOD approval](https://www.oklink.com/xlayer/tx/0xbcbea2fdd9e99fe1ead745e7ec67af88bd6498799a3931e45229aa13ff5f1a71),
[Dean approval](https://www.oklink.com/xlayer/tx/0xa1a27f2e917da620d235756cc98d28ad61b8b1e5bbbe285fbc0241d38e3ece64),
[Registrar approval](https://www.oklink.com/xlayer/tx/0x16b66265aa784860091274e96f1e287207707f331fe09e9ad91d38b2493b1064), and
[paid delivery](https://www.oklink.com/xlayer/tx/0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5).

The public run used `8,803,145` gas in total, including four account-funding
transfers and the correction transaction. At `20,000,001 wei` this was
`0.000176062908803145 OKB` in gas. The graduate also transferred the application
fee of `0.0001 OKB`, which remains in `CredentialVault.accruedPayments()`;
including that payment, public workflow outlay was `0.000276062908803145 OKB`.

The corrected public state is `0x00 → 0x01 → 0x03 → 0x07`, version `8`,
not revoked. The final destination was the keccak commitment of
`Eastlake Graduate School|records@eastlake.example`. The resulting authorization
ID was `0x5880a7677ea8100752f13e72afaf58d0fb5a9121ecdecb22336562df25b16624`.

The official processor and circuit were checked before deployment: bytecode was
present, `circuitInfo(47)` returned `(4,1,0,3)`, and the adapter’s immutable
`processor()`/`circuitId()` returned the official address and `47`. The final
fact-derived policy preview returned `0x0f`; a live read-only call to the adapter
from the vault returned `true`; official circuit component reads returned
`0x01`, `0x00`, `0x00`; and the mined delivery transaction emitted
`DeliveryPolicyEvaluated(inputs=0x0f, allowed=true, expectedVersion=8,
currentVersion=8)`.

The public RPC does not expose `debug_traceTransaction`, so a node-native
call-tree trace is unavailable. The evidence above combines the successful
mined receipt, the vault policy event, immutable adapter wiring, and live
read-only calls; it does not claim an unavailable public opcode trace.

The hosted browser proof completed normally and with the university service
flag unavailable. The URL contained only the authorization reference. The
encrypted relay response was `replicated-local`; original and retrieved payload
hashes were both
`0xd01a9bdcd56af5dead6fc7bb1487a60aa48ac3275ff0955376ec45b3875bc831`, and
the browser decrypted and verified the fictional transcript with a
non-exportable recipient key.

## Historical local X Layer fork execution (development evidence)

- Fork source: `https://xlayerrpc.okx.com`
- Source chain ID: `196`
- Local chain ID: `31337`
- Local RPC used for the captured run: `http://127.0.0.1:18545`
- Official processor read: `0x69F663931209096037474d7C20402232E5C762cA`, circuit `47`
- Official processor bytecode observed: 295 bytes
- Official circuit `eval(47, 0x03)`: `0x01`

The opt-in fork tests pass against the official RPC:

```text
2 tests passed, 0 failed
```

## Independent TAP-02-compatible deployment

The local demo deployed the independent implementation and registered the academic artifact:

| Item | Address / value | Gas used |
|---|---|---:|
| Compatible factory | `0x9e545e3c0baab3e08cdfd552c960a1050f373042` | 2,728,049 |
| Factory deployment tx | `0xbad0a512181da63f92f6c116fa9f40681fd07f811abaf841c8f74628bed9ab9d` | — |
| Compatible processor | `0x330981485Dbd4EAcD7f14AD4e6A1324B48B09995` | — |
| Processor creation tx | `0xfe405f9073a7e1e4df203b4e79170e6be2c9d24198de08820a84ae0090e4a8cd` | 2,259,906 |
| Academic circuit (base) | `1` | — |
| Academic circuit tapeout tx | `0xf8c5a3606e526cc335c2cd68d41a4a0f92094ca298f6675f688b30c1350c1a80` | 262,051 |
| Academic REF wrapper | `2` | 189,179 |
| Academic REF tapeout tx | `0x61ceea303d3d0c6dcac81d26cf2e40cf1b9f1ed60f6b25e502f5667d9b348ad5` | — |

The base artifact metadata is `(nIn,nOut,nState,gateCount) = (3,1,3,18)`, with 15 NAND and 3 LATCH records in 117 bytes. Circuit `2` is a REF wrapper that reuses circuit `1`; its registered netlist is the policy artifact used by CredentialVault. The actual transition reads were:

```text
step(0x00, 0x01) -> newState 0x01, output 0x00
step(0x01, 0x02) -> newState 0x03, output 0x00
step(0x03, 0x04) -> newState 0x07, output 0x01
```

## Application workflow

| Item | Address / result | Gas used |
|---|---|---:|
| CredentialVault | `0xf5059a5d33d5853360d16c683c16e67980206f36` | 1,814,975 |
| CredentialVault deployment tx | `0xa8657628216da0d11419f0bcbea42daed310e8c0b11b420299dc0e726bd5a842` | — |
| Delivery adapter | `0x95401dc811bb5740090279ba06cfa8fcf6113778` | 431,068 |
| Policy configuration tx | `0xdff16103ba06a2c99916d954d0865caa6cf0aecc7bc935c3e70afee6693b1b74` | 47,343 |
| Credential creation tx | `0xa4be2d7a333fa6261494eb4ae0b939f1b1768b51a41caaef1e89085cb0af78b5` | 116,522 |
| Recipient key registration tx | `0xe70e71b7812c51d4b6496d6afe6532be67783f0347c0c9cd50bc9ea54921e305` | 51,397 |
| HOD approval tx | `0x2ac36a1f3dd05db113d1be9cbf44af6d0649c71e1a309ff73f055108fab025f3` | 186,113 |
| Dean approval tx | `0xd2ab8b932a84d4da7e16ff88e82f7374ad6de52c1235950b2b8f6e0dd6b7b1e4` | 188,301 |
| Registrar approval tx | `0xdd1a2f6a3a948d5aeea9de578e49c6778ca267edb9c9e6b1bb8f770aa68af504` | 190,515 |
| Delivery authorization tx | `0x7cba3db5764a2b6409255b5ecf1a23f7490adc07b846fd2fb3b4dd779cc6c30b` | 167,038 |

The resulting states were `0x00 → 0x01 → 0x03 → 0x07`, followed by one authorized delivery with a recipient-, browser-key- and destination-bound authorization ID. The delivery fee in this local run was `100,000,000,000,000` wei (`0.0001 OKB`). The corrected workflow consumed `8,632,457` gas, including the REF wrapper tapeout and recipient-key registration.

The live read-only X Layer gas quote used for planning was `20,000,001 wei` (`0.020000001 gwei`) at `2026-12-01T06:43:26Z`. The corrected fork receipts are local evidence only; the reproducible estimator combines them with fresh public constructor estimates and never signs or broadcasts.

## Native call traces

The corrected HOD, Dean and Registrar traces each contain:

```text
CredentialVault.approve (0xa53a1adf)
  STATICCALL 0x330981485Dbd4EAcD7f14AD4e6A1324B48B09995
  selector 0xe8281a1a (step), circuit 2
```

The corrected delivery trace contains:

```text
CredentialVault.requestDelivery (0x8368ae03)
  STATICCALL VerifiGateTapeOutAdapter (0x95401dc811bb5740090279ba06cfa8fcf6113778)
    adapter input: fact-derived 0x0f
    STATICCALL 0x69F663931209096037474d7C20402232E5C762cA
      selector 0x934d06ea (eval), circuit 47, input 0x03 => output 0x01
    STATICCALL 0x69F663931209096037474d7C20402232E5C762cA
      selector 0x934d06ea (eval), circuit 47, input 0x03 => output 0x01
    STATICCALL 0x69F663931209096037474d7C20402232E5C762cA
      selector 0x934d06ea (eval), circuit 47, input 0x03 => output 0x01
  adapter output: 0x01
```

All three official calls returned policy output `0x01` in the captured fork trace. This proves local execution through both the independent approval processor and the official forked delivery processor; it is not public-chain evidence.

## Tests

```text
TapeOutCompatibleProcessorTest: 14 passed, 0 failed
Offline regression excluding opt-in network tests: 45 passed, 0 failed
Opt-in X Layer fork tests: 2 passed, 0 failed
Frontend production build: passed
Browser workflow: 14/14 passed; invalid academic data was rejected, and approved-transcript delivery authorization plus encrypted storage acceptance took 10,459 ms in the captured local run
Wrong-recipient browser proof: rejected; URL contained no key material
Independent storage replication proof: matching hashes after first node stopped
```

The 14 processor tests include differential calls to the MIT TAP-02 Python reference, NAND truth tables, LATCH feedback, REF composition, malformed/cyclic references, lenient packing, exhaustive 8×8 academic vectors, reachable transitions and resource-limit rejection.

## Boundaries

The compatible processor is an independent implementation with documented
storage/resource limits. It is deployed at the public address listed above but
is not the official TapeOut factory or official processor. Its factory registry
does not accept official processors, so standards-compatible `REF`
interoperability with the official processor remains unproven. The official
delivery adapter and circuit 47 were used in the public delivery transaction;
the independent processor and REF wrapper handled academic approval state.
Encrypted storage is an independent local replicated service used by the
hosted demo; no official TapeRelay integration, geographic distribution, or
cloud-cost reduction claim is made.
