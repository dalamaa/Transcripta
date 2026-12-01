# Three-minute demonstration script

## 0:00–0:20 — Product promise

“Transcripta lets a university approve a fictional academic credential once. A graduate then pays for a recipient-specific delivery without asking the Registrar to sign again.”

Open the local portal and keep the role selector visible only as a local demonstration control.

## 0:20–0:55 — Validate and create the record

As Registry staff, open **Student records → Issue transcript**. Briefly enter an invalid grade to show that issuance is blocked, then enter the fictional student and one valid course. Show the calculated credit units, CGPA and classification. Preview the transcript and issue it.

Say: “Personal record fields remain in the local encrypted application store. CredentialVault receives the credential ID and transcript hash.”

## 0:55–1:30 — Institutional approval

Open **Approval requests**. First switch to the Graduate role and click approval to show the contract rejection. Then switch to HOD, Dean and Registrar and approve in order. Show the timeline moving from 1 to 3 to 7.

Say: “The vault authenticates each institutional wallet, passes the previous state to the sequential processor, validates the returned state and output, and persists only monotonic approval bits.”

## 1:30–2:05 — Paid delivery

Switch to the Graduate workspace. Enter a fictional receiving institution and email. Confirm the `0.0001 OKB` local demonstration payment. The recipient browser key is registered once by the recipient wallet; the delivery transaction derives four eligibility bits from approval, payment, destination/key binding and credential version. Open the generated verification link and point out that it contains only the delivery reference, not an encryption key.

## 2:05–2:35 — Recipient verification

Click **Verify and retrieve**. Show the verified result and document hash. Explain that the recipient browser holds its private P-256 key in IndexedDB; the relay stores ciphertext and public wrapping metadata only.

Open the developer workspace, mark the optional university record service unavailable, and return to verification. The same encrypted relay and on-chain checks still pass. The two-node local storage proof separately stops one storage process and retrieves the ciphertext from the surviving replica.

## 2:35–3:00 — Failure cases and honesty

Open the same reference in a separate recipient browser and show that its key is rejected. Tamper with the local relay object and verify that authentication/hash validation fails. Revoke the credential and verify that a new lookup fails. Finish in the developer workspace:

“Native TapeOut circuit 47 is proven in the local X Layer fork. The approval path also runs the registered academic netlist through our independent TAP-02-compatible processor implementation. That processor is a local-fork deployment, not an official public X Layer processor; the distinction is documented rather than hidden.”
