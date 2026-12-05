# Three-minute demonstration script

> **Superseded planning artifact.** This script describes the earlier ordered-approval vault and must not be used as the current product or as a request to alter the frozen video. The [final approved video](https://youtu.be/jkam7JhtDHY) and [freeze record](FINAL_TRANSCRIPTA_VIDEO_APPROVAL.md) are authoritative. Current Transcripta begins after a university's own academic approval; the December 1 HOD/Dean/Registrar events are historical evidence only. The public [guided interactive demo](https://transcripta.penipex.com/try) is documented in the [README](../README.md) and [judge guide](JUDGE_GUIDE.md).

Target duration: 2 minutes 50 seconds. Use fictional Nigerian graduate data and the public evidence record. Do not show private wallets, private keys or a fresh browser bypassing recipient encryption.

## 0:00–0:20 — The human problem

“A graduate can finish a degree, pay for a transcript and still miss an admission or scholarship deadline if the record arrives too late. Universities also repeat approval and payment work for every destination. Transcripta is built to remove that wait after the record has been approved.”

Show the landing page headline: **Your transcript. Without the wait.**

## 0:20–0:45 — The institutional promise

“Universities are our customers. Transcripta is managed academic infrastructure for institutions that do not need blockchain expertise. A pilot can start with one department alongside the existing student-information system. Staff approve a record once, preserve legitimate transcript revenue, and make approvals, corrections and payments traceable. Graduates are the beneficiaries; receiving institutions verify the result.”

Open the institution portal with the fictional Northbridge University workspace.

## 0:45–1:15 — Validate and create the record

Open **Student records → Issue transcript**. Enter a fictional Nigerian graduate and one course. Briefly enter an invalid grade to show validation, then correct it. Show calculated units, CGPA and preview. Issue the transcript.

Say: “The application validates structured academic data before creating a commitment. Plaintext record data and document keys stay off-chain.”

## 1:15–1:40 — HOD, Dean and Registrar approval

Open **Approval requests**. Show the unauthorized or out-of-order failure state if it is already available in the prepared evidence. Then approve in order with HOD, Dean and Registrar. Show the timeline moving from `0x01` to `0x03` to `0x07` and the activity history.

Say: “The contract authenticates each role, the academic policy processor evaluates the previous state, and CredentialVault persists only the validated monotonic transition.”

## 1:40–2:05 — Paid destination delivery

Switch to the graduate workspace. Enter a fictional receiving institution and email. Review the `0.0001 OKB` application fee and confirm. Explain that this payment is separate from gas and remains accrued in the demonstration vault.

Say: “Once approved, the graduate chooses a destination. The Registrar does not sign this same credential again.”

Add: “The current demo uses wallet signatures and OKB. A commercial service would absorb that complexity through managed gas, familiar authentication and local-currency settlement, while keeping individual officer accountability.”

## 2:05–2:30 — TapeOut evidence

Open **Developer notes** or the judge guide. Point to official processor `0x69F...62cA`, circuit `47`, and the public delivery transaction. Explain:

“The delivery transaction derives its policy input from authenticated application facts. The official TapeOut adapter is mandatory and fails closed if the circuit denies or reverts. The academic approval path uses a separate independently implemented TAP-02-compatible processor with registered NAND, LATCH and REF netlists.”

Do not claim an opcode trace; show the receipt and `DeliveryPolicyEvaluated` event instead.

## 2:30–2:50 — Recipient verification and honest boundary

Open the enrolled verification browser and show the verified result, document hash and public delivery link. Toggle the university-service outage flag and show that the already authorized lookup still passes.

Say: “The browser decrypts ciphertext with its enrolled identity and checks the approved hash and authorization against public state. This MVP creates genuine X Layer activity and requires official TapeOut circuit 47 for delivery. It does not claim official TapeRelay, geographic storage or production key recovery. It proves the core continuity and accountability workflow and a credible managed-service path for universities.”
