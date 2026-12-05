# Independent judge guide

This is the shortest evidence-backed path through Transcripta. No wallet, administrator credential or OKB is required. The approved 02:59.200 video is intended for separate hackathon submission; its frozen local source and checksum are recorded in [FINAL_TRANSCRIPTA_VIDEO_APPROVAL.md](FINAL_TRANSCRIPTA_VIDEO_APPROVAL.md).

## 1. Start with the product

- [Open Transcripta](https://transcripta.penipex.com)
- Read the first screen: “Your transcript. Without the wait.”
- Open the **Institution portal** to explore fictional records, delivery history, exceptions and illustrative revenue.
- Open the **Graduate portal** to inspect the request journey. The public tour does not submit a paid request.
- Open [Receiving institution](https://transcripta.penipex.com/recipient) and [Verify a record](https://transcripta.penipex.com/verify) for the recipient experience. A fictional notification cannot pass cryptographic verification.
- Open **Developer notes** for genuine mainnet evidence, mandatory TapeOut execution and the public read-only boundary.

## 2. Inspect the public workflow

The actual mainnet demonstration credential ended in approval state `0x07`, version `8`, not revoked. The delivery fee was `0.0001 OKB` and remains accrued in the public vault. This historical transaction is separate from the fictional browser records. Start with [TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md) for the exact evidence record.

Key public contracts:

| Component | Address / ID | Explorer |
|---|---|---|
| CredentialVault | `0xA0AF92b3dbd6C237ca71cD802Fb82Bb8DccBcAe9` | [address](https://www.oklink.com/xlayer/address/0xA0AF92b3dbd6C237ca71cD802Fb82Bb8DccBcAe9) |
| Official TapeOut processor | `0x69F663931209096037474d7C20402232E5C762cA` | [address](https://www.oklink.com/xlayer/address/0x69F663931209096037474d7C20402232E5C762cA) |
| Official delivery adapter | `0x9ca1F3Cf0B89bb9354Be03D58Ba53Ef137451129` | [address](https://www.oklink.com/xlayer/address/0x9ca1F3Cf0B89bb9354Be03D58Ba53Ef137451129) |
| Independent processor | `0x3E13fCae01FF723856Fb25Dbea5c90400BF91d47` | [address](https://www.oklink.com/xlayer/address/0x3E13fCae01FF723856Fb25Dbea5c90400BF91d47) |

Official circuit: `47`. Independent academic base circuit: `1`. Independent REF wrapper: `2`.

## 3. Verify transaction evidence

- [Credential creation](https://www.oklink.com/xlayer/tx/0x8794f058f32d2c7d4b08d9b4fd9b708901c67ad145af8e0f28d8685470b2fe10)
- [Issuer correction](https://www.oklink.com/xlayer/tx/0x503f0ddd1cc63e2307dcbf53d72c87e624872e9122755cea100129963ab5580e)
- [HOD approval](https://www.oklink.com/xlayer/tx/0xbcbea2fdd9e99fe1ead745e7ec67af88bd6498799a3931e45229aa13ff5f1a71)
- [Dean approval](https://www.oklink.com/xlayer/tx/0xa1a27f2e917da620d235756cc98d28ad61b8b1e5bbbe285fbc0241d38e3ece64)
- [Registrar approval](https://www.oklink.com/xlayer/tx/0x16b66265aa784860091274e96f1e287207707f331fe09e9ad91d38b2493b1064)
- [Paid delivery](https://www.oklink.com/xlayer/tx/0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5)

The delivery receipt emitted `DeliveryPolicyEvaluated` with fact-derived input `0x0f`, `allowed=true`, expected/current version `8`. The official processor and circuit were checked for bytecode and metadata before deployment. The public RPC does not expose `debug_traceTransaction`, so the evidence does not claim an opcode trace.

## 4. Understand the user journey

Use the [institution onboarding guide](INSTITUTION_ONBOARDING.md) and [three-minute script](DEMO_SCRIPT.md). The complete refined write workflow is implemented and reproduced on a local fork with the newer vault. Public judges can inspect the screens and real mainnet evidence, but cannot run those writes on the older deployed vault. The historical mainnet delivery is evidence-only in this candidate: its enrolled recipient key is private, and the refined verifier expects the newer vault interface. The enrolled browser proof and wrong-recipient rejection are documented in the technical evidence.

## 5. Read the limitations before judging

Transcripta does not claim official TapeRelay, geographically distributed storage, production key recovery, a university SIS integration, Naira settlement, guaranteed data truth, or production readiness.
