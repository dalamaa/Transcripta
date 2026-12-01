# Technical evidence

All transaction evidence below is local Anvil state. No public transaction was broadcast.

## Local X Layer fork execution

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

The compatible processor is an independent implementation with documented storage/resource limits. It has not been deployed publicly and is not claimed to be the official TapeOut factory. Its factory registry does not accept official processors, so standards-compatible `REF` interoperability with the official processor remains unproven. The delivery adapter does call official circuit `47` in the local X Layer fork, but no public Transcripta deployment is claimed. Encrypted storage is an independent local replicated service used for the demo; no official TapeRelay integration is claimed.
