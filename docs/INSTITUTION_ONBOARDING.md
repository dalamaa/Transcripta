# Institution onboarding guide

This guide is for a university administrator evaluating the fictional Transcripta MVP. It describes what is demonstrated today and what still requires deployment or integration work. The interface keeps blockchain terms out of ordinary academic actions; the developer evidence is linked separately.

## What the MVP is for

Transcripta is an institutional credential continuity layer. A university validates a record, routes it through HOD, Dean and Registrar approval, and then lets a graduate pay for recipient-specific deliveries without repeating the approval sequence.

The public demonstration uses Northbridge University and fictional records. It is not connected to a real student information system.

## Adoption without blockchain expertise

The intended buyer is a traditional university. Academic staff should be trained on validation, approvals, corrections and exception handling, not on cryptocurrency infrastructure. Transcripta is intended to operate the application, chain configuration, protocol resources, monitoring and support as a managed service while preserving individual officer accountability.

The current hosted MVP still requires an injected wallet, X Layer network switching, user signatures, OKB for gas and the demonstrated OKB delivery fee. Role wallets and policy addresses are configured through deployment procedures, and recipient encryption identity is created in the browser. Embedded wallets or passkeys, sponsored transactions, Transcripta-managed gas, local-currency billing, institution-controlled bank settlement and enterprise key recovery are proposed commercial capabilities, not current features.

## Progressive onboarding path

An institution can adopt the continuity-layer model without replacing its student-information system immediately:

1. Complete institutional verification and agree accountable roles and service terms.
2. Configure the issuer, HOD, Dean, Registrar and academic policy.
3. Start with one department or graduating cohort.
4. Import or prepare selected records and validate local grading and correction procedures.
5. Train staff on the ordinary academic workflow.
6. Activate graduate delivery and recipient verification.
7. Measure turnaround, processing workload, correction rates, payment reconciliation, availability, satisfaction and operating cost.
8. Expand progressively after the institution accepts the results.

The MVP supports the workflow and evidence for fictional data, but it does not provide self-service multi-university onboarding, a production SIS connector or an existing university pilot.

## Administrator workflow

### 1. Configure the institution and roles

For the current deployment, the issuer, HOD, Dean, Registrar and graduate wallets are configured through deployment scripts and contract configuration. A production institution would complete a controlled onboarding process with role ownership, key recovery and change-management procedures.

The hosted interface does not provide self-service multi-university registration.

### 2. Configure academic rules

The demonstration uses a fixed grading scale: A = 5, B = 4, C = 3, D = 2, E = 1 and F = 0. Supported validation checks and the academic policy circuit are documented in the repository. A different institutional rule set requires administrator configuration and testing; it is not silently inferred by the browser.

### 3. Prepare or enter a record

Open the institution portal and choose **Student records**. Enter the fictional student's name, matriculation number, faculty, department, programme, admission and graduation years, recipient wallet, and course rows. CSV import is available in the demonstration form; bulk SIS import is not claimed.

### 4. Validate the record

The browser validates required fields, course units, grades, sessions, duplicate course entries and calculated totals. Correct any highlighted inconsistency before issuance. The browser creates an encrypted document and sends the credential commitment and document hash to CredentialVault.

### 5. Review and correct

Open **Transcripts** or **Approval requests** to review the same record. Corrections are versioned and appear in the contract activity history. A correction does not erase the previous on-chain event history.

### 6. Complete institutional approvals

Use the institutional wallets in order:

1. Head of Department
2. Dean of Faculty
3. University Registrar

Each approval is authenticated by the contract, evaluated through the registered academic policy processor, checked against the previous state and persisted as a monotonic state transition. An out-of-order or unauthorized approval is rejected.

### 7. Make the record eligible for delivery

After state `0x07`, the record is finalized for delivery. The university does not need to sign every future destination request. Revocation or correction remains possible through the configured contract rules and versioned records.

### 8. Let the graduate request delivery

The graduate opens **Delivery requests**, enters the receiving institution and email, reviews the destination and fee, and confirms payment. The demonstrated fee is `0.0001 OKB`; it is an application payment, not gas. The delivery is bound to the approved credential, recipient key, destination and current version.

### 9. Verify the recipient delivery

The recipient opens the reference in the enrolled browser. The verifier retrieves ciphertext, reads CredentialVault state, checks the document hash and authorization binding, decrypts the envelope with the browser identity and displays the verified record. The URL contains the authorization reference, not the document key.

### 10. Review history

The institution can review approval, correction, withdrawal, payment and delivery activity. Public transaction links are available in the discreet transaction notice and the technical evidence record.

## What the hosted interface supports

- Public X Layer reads and injected-wallet writes when the relevant institutional or graduate wallet is connected.
- Fictional record entry, course validation and transcript preview.
- Ordered approval flow and role-specific failure messages.
- Destination-specific delivery with payment enforcement.
- Recipient verification, encrypted retrieval and a university-service outage demonstration.
- Public explorer links for confirmed writes.

## What still requires administrator or deployment work

- Adding a real institution and its role wallets.
- Integrating a university student-information system.
- Production key custody, recovery, rotation and incident response.
- Naira payments, bank settlement, invoicing and reconciliation.
- High-availability, geographically separate storage.
- Official TapeRelay onboarding, which is not claimed by this MVP.
- Production privacy, retention, accessibility and regulatory review.

## Graduate quick guide

1. Confirm that the institution has completed the three approvals.
2. Open **Delivery requests**.
3. Enter the receiving institution and recipient email.
4. Review the fee and destination.
5. Confirm payment from the graduate wallet.
6. Share the generated verification reference with the intended recipient.

Payment authorizes a request; it does not prove that a recipient has opened or downloaded the file.

## Receiving institution quick guide

1. Open the verification link or enter its request reference at `/verify`.
2. Use the enrolled recipient browser identity.
3. Select **Verify and retrieve**.
4. Review the approved record, document hash, authorization status and public delivery confirmation.

The verifier can continue when the optional university record service is unavailable, provided the Transcripta application, encrypted storage and X Layer remain available. This does not make a downloaded document uncopyable or reversible.

## Evidence and screenshots

See [TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md), [PUBLIC_DEPLOYMENT.md](PUBLIC_DEPLOYMENT.md) and [SCREENSHOTS.md](SCREENSHOTS.md). The examples use fictional records only.
