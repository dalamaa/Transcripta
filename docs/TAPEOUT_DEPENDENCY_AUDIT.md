# TapeOut dependency, X Layer integration and ecosystem economic audit

**Current-product interpretation (2026-12-05):** This is a preserved technical audit of the December 1 earlier vault and refined local extension. Its HOD/Dean/Registrar approval path and repeated-approval gas calculation are historical or counterfactual, not the current required workflow. Transcripta starts after a university's own academic approval. The approved local /try candidate adds a tab-isolated modeled journey, browser-local PDF integrity check, 13-event historical audit and live read-only official circuit evaluation. See [README](../README.md), [ECOSYSTEM_VALUE.md](ECOSYSTEM_VALUE.md) and [JUDGE_GUIDE.md](JUDGE_GUIDE.md).

Audit date: 2026-12-03. This document audits the repository at commit
`bcad336` plus the narrowly scoped local hardening changes described below.
Read-only X Layer verification was performed during this audit. No transaction,
deployment, funding transfer, purchase, or TapeOut resource acquisition was
performed.

## Executive result

Transcripta has a genuine official TapeOut dependency in the public happy-path
delivery workflow. The deployed CredentialVault calls the immutable adapter;
the adapter evaluates official X Layer processor `0x69F663931209096037474d7C20402232E5C762cA`,
circuit `47`, three times to compose a four-input AND. A successful public
delivery receipt contains `DeliveryPolicyEvaluated(inputs=0x0f, allowed=true)`
and `DeliveryAuthorized`. Removing or breaking that configured policy gate makes
delivery fail closed.

The independent TAP-02-compatible processor is also deployed and used by the
public CredentialVault's approval path at circuit `2`. It is not an official
TapeOut processor or an official factory registration. It provides a reusable,
independently inspectable academic approval artifact, but official TapeOut
interoperability for its REF circuit has not been demonstrated.

The public deployment and the current local source are not identical. The
public vault predates the local imported-record/durable-paid-request extension:
read-only selector and call probes show that the public vault does not expose
`certifier()`, `certifyImportedCredential`, `registerPaidRequest`, or
`requestDeliveryForPaidRequest`. Those functions exist in the current local
source and are covered by local tests, but they must not be described as public
mainnet functionality until a separately approved migration or redeployment.

TapeRelay is not integrated. Encrypted storage in the hosted/local application
is Transcripta's local replica abstraction. Current TapeOut utilization is
proven; direct TapeOut protocol revenue from demonstrated evaluations has not been established.

## Evidence classification

| Evidence | Result | Boundary |
| --- | --- | --- |
| Public X Layer chain read | Chain ID `196`; fresh `eth_gasPrice` `20,000,001 wei` (`0.020000001 gwei`) | Read-only; price is volatile |
| Official processor read | `circuitInfo(47) = (4, 1, 0, 3)`; `eval(47, 0x03) = 0x01` | Official circuit is existing protocol state |
| Public delivery receipt | Status `1`, block `77346751`, gas `167,038`; policy event `0x0f/true` | Receipt proves event and success, not an unavailable opcode call tree |
| Public vault state | State `0x07`, version `8`, not revoked; `accruedPayments = 0.0001 OKB` | One fictional credential only |
| Independent processor read | Code present; circuits `1` and `2` both `(3,1,3,18)`; `step` reaches `0x07/0x01` | Independent implementation, not official TapeOut |
| Local fork trace | Adapter calls the forked official processor three times during delivery | Ephemeral local fork, not public-chain evidence |
| Local regression tests | 50 Solidity tests passed after hardening | Local EVM tests; not a public deployment proof |
| TapeRelay | No accepted object, developer key, or official container for Transcripta | No integration claim |

## Official protocol references

The [official TAP-02 draft](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md)
defines the NAND/LATCH/REF netlist, bit packing, `eval` and `step` interfaces,
well-formedness rules, and the distinction between read-only evaluation and
state-changing tapeout. Its [MIT reference implementation](https://raw.githubusercontent.com/TapeOutProtocol/TAPs/main/assets/tap-02/reference.py)
is used by the repository's differential tests. TAP-02 is a draft standard;
compatibility with the documented semantics is not the same as official
processor ownership.

The [official TAP-10 draft](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-10.md)
documents DeWEB access/messaging and the chain configuration model. It does not
turn Transcripta's HTTP relay into TapeRelay, and the draft records that the
relevant ecosystem contracts remain subject to upgrade and review boundaries.

## 1. Actual execution architecture

### Academic record registration

1. Registry/issuer validates fictional academic fields in
   `frontend/components/portal-shell.tsx` and reserves the normalized local
   identity in `frontend/app/api/academic-records/route.ts` when local mode is
   enabled.
2. The browser creates an encrypted document and computes its content hash.
3. The issuer calls `CredentialVault.createCredential(credentialId, recipient,
   transcriptHash)`.
4. The contract stores the recipient, hash, version `1`, and state `0x00`, then
   emits `CredentialCreated`.

TapeOut is not involved in creation. This is intentional: TapeOut evaluates
policy; it does not validate the truth of a university's source data.

Public evidence: `createCredential` transaction
`0x8794f05832f2c7d4b08d9b4fd9b708901c67ad145af8e0f28d8685470b2fe10`, gas
`116,522`, status `1`.

### Historical certification/import path

The current local source adds `certifyImportedCredential`, which commits an
evidence hash and marks a record certified without replaying historical HOD,
Dean and Registrar signatures. It is issuer/certifier authenticated and the
official delivery policy remains mandatory later. This path is covered locally,
but the public vault selector probe showed that the deployed public vault does
not expose it. It is therefore a local implementation milestone, not public
mainnet evidence.

### Academic correction and versioning

The issuer calls `correctCredential`. The contract changes the transcript hash,
resets approval state to `0x00`, clears the local certification flag, increments
the version, and emits `CredentialCorrected`. Existing delivery history remains
historical in the current frontend; fresh certification/approval is required
before a new delivery. A revoked version is not silently edited back into the
same version.

Public evidence: correction transaction
`0x503f0ddd1cc63e2307dcbf53d72c87e624872e9122755cea100129963ab5580e`, gas
`41,898`, status `1`.

### Paid request and delivery authorization

There are two deliberately distinct implementations:

- Public frozen deployment: after the record is eligible, the graduate calls
  `requestDelivery` with the exact configured payment.
- Current local MVP: `registerPaidRequest` records payment and destination
  before record availability; the local worker later calls
  `requestDeliveryForPaidRequest` once the record is certifiable. The payment is
  not charged a second time.

The current local code derives four bits from authenticated business facts:

| Bit | Fact |
| ---: | --- |
| `0x01` | Credential is approved/certified and not revoked |
| `0x02` | Payment equals the configured delivery fee |
| `0x04` | Caller is the recorded recipient, destination is nonzero, and the registered recipient key matches |
| `0x08` | Credential is live and the supplied version is current |

`CredentialVault` passes the packed byte to
`VerifiGateTapeOutAdapter.evaluateComposedAnd`. The adapter computes
`F(A,B,0,0)`, `F(C,D,0,0)`, and `F(X,Y,0,0)` against circuit `47`, where
`F(A,B,C,D) = (A AND B) OR (C AND D)`. Three exact `0x01` results are required.
The adapter is authorized only for the vault, and the vault configures its
policy only once. A false result or processor failure reverts before the
authorization and payment state change.

The valid public request produced `0x0f`, `allowed=true`, version `8`, and one
`DeliveryAuthorized` event. The receipt was independently re-read during this
audit and contains the policy and authorization logs. The public RPC does not
provide `debug_traceTransaction`, so no public opcode-level call tree is
claimed. The local fork trace shows the three nested official `eval` calls.

### Destination correction

The audit found that the prior local UI changed a destination in browser state
but could not update the already committed on-chain `PaidRequest.destination`.
That caused a correct contract rejection on retry. The local fix adds
`updatePaidRequestDestination`, restricted to the original requester before
consumption, preserving the original payment and emitting
`PaidRequestDestinationUpdated`. The retry then uses the corrected commitment
and still passes through the official TapeOut gate.

This fix is local and un-deployed. The public frozen vault has no such selector;
public destination-correction support requires an approved contract migration
or a new-request policy.

### Revocation and signing authority

The issuer can revoke a credential, incrementing its version and emitting
`CredentialRevokedRecord`. Delivery checks the live non-revoked version, so a
revoked current credential cannot receive a new authorization. An issuer-only
correction may create a legitimate new version after revocation; this is a
correction/review path, not erasure of the prior on-chain record.

The owner can change issuer, certifier and institutional role wallets. Ownership
transfer is two-step, but there is no multisig, timelock, or institutional key
recovery policy in the contract. This is a production governance limitation.

### Recipient verification

The recipient reference contains an authorization identifier, not the private
encryption key. The browser retrieves ciphertext, unwraps the document key with
the enrolled recipient identity, authenticates the AES-GCM payload, checks the
document hash and reads current credential state from the public chain. A
revoked credential is blocked by the current workflow, but a document already
downloaded cannot be remotely erased and a previously disclosed key cannot be
recalled.

## 2. Mandatory TapeOut dependency matrix

| Case | Test/evidence | Result |
| --- | --- | --- |
| A. Valid certified/approved record, payment, recipient and version | Public delivery receipt; local fact-derived policy tests | **Pass**: `0x0f`, `true`, authorization emitted |
| B. Missing or uncertified record | Local `testDeliveryRequiresPolicyApproval`; local worker leaves queued request pending | **Pass locally**; no public exception-path proof |
| C. Invalid/unconfirmed payment | Local `testIncorrectPayment`; payment bit is absent and exact payment is enforced | **Pass locally** |
| D. Incorrect recipient/key/destination | Local `testRecipientSubstitution`; policy bit and caller checks reject | **Pass locally** |
| E. Revoked or superseded credential | Local `testRevocationBlocksFutureDelivery` and `testSupersededCredentialRequiresFreshApprovals` | **Pass locally** |
| F. Processor unavailable/reverting | Local adapter and vault failure tests use controlled reverting doubles | **Pass as a controlled local failure**; no official mainnet was altered |
| G. Processor returns rejection | Local false-output/policy-denial tests | **Pass locally**; public negative transaction not broadcast |
| H. No adapter configured | Vault rejects unset policy with `DeliveryPolicyFailure` | **Pass in local contract tests** |
| I. Direct vault invocation | Direct calls still enforce caller, payment, version, recipient/key, and the policy call | **No bypass found** |
| J. Adapter replacement/privileged bypass | Adapter config is immutable; vault policy is one-time; unauthorized adapter calls and replacement tests pass | **Pass for replacement path**; owner governance remains privileged |
| K. Worker restart/retry | Atomic queue writes, on-chain `consumed`/version/destination checks, and prior local orchestration proof | **Pass for the local worker**; public vault has no durable queue interface |

The ordinary Solidity checks could implement equivalent Boolean logic. TapeOut's
actual contribution here is a separately addressable, inspectable circuit policy
whose output is required at the application boundary. The product should not
claim that NAND makes Boolean logic impossible or automatically decentralizes
the university's source data.

## 3. Independent TAP-02-compatible processor

The current public independent processor is
`0x3E13fCae01FF723856Fb25Dbea5c90400BF91d47`, created by independent factory
`0x7430E66C296E5431E03f7965B39C661E62AdF68F`. Read-only verification found
deployed bytecode, `nextId() = 3`, and:

```text
circuit 1: circuitInfo = (3, 1, 3, 18)
circuit 2: circuitInfo = (3, 1, 3, 18)
step(2, 0x00, 0x01) -> 0x01, 0x00
step(2, 0x01, 0x02) -> 0x03, 0x00
step(2, 0x03, 0x04) -> 0x07, 0x01
```

The implementation supports registered NAND, LATCH and REF netlists with
documented resource limits. Local tests compare NAND and LATCH behavior with
the TAP-02 reference and reject malformed/cyclic references. The processor is
not the official TapeOut factory, does not mint official transistor resources,
and its factory does not prove REF interoperability with official processors.

The independent circuit is meaningful only where the vault's approval path
uses it. It must not be presented as an official TapeOut resource or as proof
of official ecosystem ownership.

## 4. Public X Layer transaction inventory

The following existing receipts were re-read from `https://rpc.xlayer.tech`.
All returned status `0x1` and effective gas price `20,000,001 wei`.

| Business/deployment operation | Transaction | Gas |
| --- | --- | ---: |
| Independent factory deployment | `0x3c46869209b6f66b61cb642aeb22f1e625810964f1d37ae1327304823cb3654c` | 2,728,049 |
| Independent processor creation | `0x45f85e765c23d389418ee751ecf1388b07831a9fbf7aca54c6a43ea69d159dab` | 2,304,684 |
| Academic base circuit tapeout | `0xc0e2bfbfd9d6e4bf2dd3e2288e291d60a4b818b49eac4ba1c3611ba43f88276e` | 262,051 |
| Academic REF wrapper tapeout | `0xf24105ede11f88ae4d351abd5bb7b9dd3280c5f725ab027d2a504413cfa0ae20` | 189,179 |
| CredentialVault deployment | `0x46298035b42195e55a5b227acd51af08b81abfb85db42a20e784d7420e01e3e0` | 1,814,987 |
| Official TapeOut adapter deployment | `0x1f055c1c168aa34d4ee4a2046a66cc164fc7dde98b50e9769e81fae4d228bbd2` | 431,068 |
| Delivery policy configuration | `0x5b777795975f28b6477f4471731413c5589b436d0430083a5bc288126dbcc531` | 47,343 |
| Fictional credential creation | `0x8794f058f32d2c7d4b08d9b4fd9b708901c67ad145af8e0f28d8685470b2fe10` | 116,522 |
| Issuer correction | `0x503f0ddd1cc63e2307dcbf53d72c87e624872e9122755cea100129963ab5580e` | 41,898 |
| HOD / Dean / Registrar approvals | `0xbcbea2fdd9e99fe1ead745e7ec67af88bd6498799a3931e45229aa13ff5f1a71`, `0xa1a27f2e917da620d235756cc98d28ad61b8b1e5bbbe285fbc0241d38e3ece64`, `0x16b66265aa784860091274e96f1e287207707f331fe09e9ad91d38b2493b1064` | 186,113 / 188,301 / 190,515 |
| Recipient key registration | `0xa03169f5a885fc1ff77294ce4b5e31155b39b68dbc030a2854e1abedc22009ff` | 51,397 |
| Paid official delivery authorization | `0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5` | 167,038 |

Navigation, search, filters, transcript decryption, relay reads, and ordinary
dashboard views do not create blockchain transactions. This is correct: only
identity, approval, correction, payment, authorization, and governance events
benefit from durable on-chain evidence.

## 5. Gas and payment accounting

The verified public run consumed `8,803,145` gas, costing
`0.000176062908803145 OKB` at `20,000,001 wei`. The recipient's separate
`0.0001 OKB` application payment remains in `CredentialVault.accruedPayments()`;
it is not a gas fee. Combined public outlay was
`0.000276062908803145 OKB`. No failed public transaction is included in that
total. Local revert tests prove failure behavior but do not represent public
network expenditure.

The current official X Layer read-only values relevant to custom TapeOut work
were:

```text
factory:       0x1f09DAeFA827f02CBb40967cc91b259763760761
isSealed:      false
factory owner: 0xB3D85b42A045c1A88D800CAD0F55d2566a4D3138
factory cpuCount: 479
circuit 47 TAPEOUT_FEE: 0.0013 OKB
transistor supplyCap: 2,100,000
transistor minted:    2,100,000
transistor mintPrice: 0.00066 OKB
transistor protocolFee: 0.00066 OKB
creator balance: 305,758 NAND / 8,100 LATCH
```

These are resource/tapeout views, not costs incurred by the current delivery
workflow. Circuit `eval` and `step` are read-only interfaces; the delivery
adapter performs them by static call. Transcripta did not purchase resources or
pay a tapeout fee for circuit `47`.

## 6. TapeOut economic contribution

The current verified contribution is utilization, not direct protocol revenue:

- each successful delivery invokes the official processor three times inside
  the adapter;
- the calls are read-only and carry no TapeOut payment;
- no new official circuit is taped out by Transcripta during delivery;
- no transistor mint, transfer, burn, marketplace purchase, or TapeRelay setup
  was performed for this workflow;
- X Layer gas was paid for Transcripta's application transactions, but gas
  expenditure must not be described as direct OKX corporate profit.

Therefore direct TapeOut revenue from the demonstrated evaluations **has not
been established**. A future custom official circuit could create protocol/resource
activity through tapeout fees and transistor burns, but that requires a
verified resource path, holder authorization or purchase, and a separately
approved transaction. It is not a current product claim.

## 7. Configurable institutional scenario (historical model)

The calculations below were made for the earlier transaction model and are retained as a historical sensitivity analysis. They do not price refined certification, durable paid requests or resumption. The current illustrative commercial scenario is 100,000 deliveries, ₦1.5 billion gross institutional transcript payment volume and ₦15 million platform revenue at an assumed ₦150 service fee. The current unbatched ecosystem illustration is 50,000 certifications on previously registered records plus 100,000 paid requests and 100,000 authorizations, or 250,000 potential transactions and 300,000 official circuit evaluations. These are assumptions, not measured adoption; separate registration and recipient-key transactions may add activity. See [ECOSYSTEM_VALUE.md](ECOSYSTEM_VALUE.md).

The following is an illustrative scenario, not actual customers, demand, or a
forecast:

```text
universities                         = 10
graduates per university             = 5,000
transcript requests per graduate    = 2
transcript fee                       = ₦15,000
institutional gross transcript fees  = 10 × 5,000 × 2 × ₦15,000
                                     = ₦1,500,000,000
```

At this scale the known transaction counts are 50,000 record registrations,
50,000 first recipient-key registrations, and 100,000 delivery authorizations.
Using the measured public gas values and the audited gas quote, these known
application operations plus ten vault/adapter/configuration sets and the
one-time independent platform deployment are approximately `0.502563 OKB` in
network fees. This is a lower-bound scenario because certification gas, paid
request registration, corrections, revocations, retries, deployment buffers,
storage, support, and institutional integration are not measured public values
and are excluded.

If every one of the 50,000 records instead repeated the three-role approval
path, the measured approval-gas addition would be approximately `0.564929 OKB`,
making the known total approximately `1.067492 OKB`, before the same exclusions.
These calculations separate:

| Flow | Meaning |
| --- | --- |
| ₦1.5bn | Hypothetical institutional gross transcript fees |
| Transcripta subscription/per-delivery price | Not set or earned in this MVP |
| X Layer gas | Network transaction cost, not protocol revenue |
| TapeOut direct revenue | Not established from demonstrated evaluations; future custom circuit creation is conditional |
| OKB delivery payment | Demonstration application payment, not Naira settlement |

## 8. Trust boundaries and migration

Current protections:

- issuer and institutional role wallets authenticate contract writes;
- approval order and monotonic state are checked both by the application and
  contract;
- credential hashes, version, recipient, destination commitment, key ID and
  authorization ID are bound into the delivery path;
- policy failure, stale version, wrong recipient/key, incorrect payment,
  duplicate delivery, and revoked credentials fail closed;
- corrections and revocations emit attributable events rather than overwriting
  old chain history;
- local relay workers now validate the envelope against the on-chain delivery
  event before storing it;
- public mode rejects the local filesystem-backed academic-identity and queue
  endpoints; those endpoints are reserved for the disposable local launcher.

Boundaries:

- the issuer remains responsible for the truth of source grades and identity;
- owner authority is not a production multisig/timelock;
- the official TapeOut factory is currently unsealed and its implementation
  governance is external to Transcripta;
- the two encrypted replicas are local application services, not official
  TapeRelay or geographic disaster recovery;
- SaaS tenant configuration remains a local demonstration/browser boundary,
  not production server-side multi-tenant authorization;
- already downloaded documents and disclosed keys cannot be revoked;
- public mainnet is the frozen happy-path deployment; the current local
  certification/paid-queue/destination-correction extension is not deployed.

Migration away from TapeOut/X Layer is possible but must be explicit. A future
system would need to preserve the old chain ID, vault, credential IDs, hashes,
versions, approval/correction/revocation events, delivery authorizations and
recipient verification references; establish a new issuer-controlled migration
record; and keep the old chain readable for historical verification. A Web2
system could provide equivalent business workflows, but it would not inherit
these existing public commitments without exporting and re-verifying them.

## 9. Recommended priorities

1. **Public/local alignment:** either migrate the public vault to the current
   imported-record/durable-paid-request contract or clearly restrict those
   features to local development. Do not present them as public.
2. **Destination correction:** deploy the audited requester-only update path or
   require a new paid request on public deployments; do not silently retry a
   changed destination against an immutable paid commitment.
3. **Governance:** place owner/issuer/role changes behind an institutional
   multisig or documented controlled key process; add recovery and rotation.
4. **Queue security:** replace the local filesystem worker with authenticated
   server-to-server orchestration before production multi-tenant use.
5. **Storage:** keep describing the current service as Transcripta local
   encrypted replicas until an official TapeRelay object is accepted and
   independently retrieved.
6. **TapeOut ecosystem:** pursue custom official circuit resources only when a
   reusable academic policy provides measured institutional value; existing
   circuit-47 utilization is already genuine and no artificial calls should be
   added.

## 10. Reproduction and validation

Read-only public checks:

```bash
node experiments/xlayer-composed-and.mjs
node experiments/xlayer-stateful-circuit-proof.mjs
```

Local contract and compatibility checks:

```bash
forge test --no-match-test 'testLive'       # 50 passed after this audit
XLAYER_RPC_URL=https://rpc.xlayer.tech forge test --match-test 'testLive'  # local fork only
```

Frontend checks:

```bash
cd frontend
npm run lint       # configured TypeScript validation, not a standalone linter
npx tsc --noEmit
npm run build
```

The public receipt list and browser/storage evidence remain in
[TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md). The local call-trace evidence
remains explicitly labeled as fork evidence. No public transaction was sent by
this audit.
