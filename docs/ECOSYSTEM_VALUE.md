# Institutional adoption and ecosystem value

This is a commercial and protocol **scenario**, not customer evidence, a price commitment or a forecast. [README](../README.md) is the current product overview. The December 1 public vault's HOD/Dean/Registrar approvals are historical only. Transcripta's refined product starts after a university's own academic approval, with authorized certification and eligible paid delivery.

## Buyers, adoption and retention

Universities are prospective B2B customers; graduates benefit; receiving institutions verify. A limited cohort, department or historical backlog pilot with a Registrar, university leadership and ICT director would measure turnaround, workload, correction rate, payment reconciliation, availability and satisfaction. Expansion across cohorts and universities would follow evidence, not an assumed partnership. Recurring demand and accumulated certified records could support retention.

A managed service could charge institutional licensing, onboarding/integration, per-delivery service fees and support. It would provide ordinary sign-in and managed per-user signing, transaction submission, gas, TapeOut operations and support while the university retains academic authority and transcript pricing. These production controls, Naira settlement, verified sender, tenant isolation and SIS integration are planned. The older proof of concept used separately provisioned signing identities and OKB. The current public site is read-only; /try remains a local approved candidate.

## Illustrative commercial scenario

| Assumption | Calculation |
| --- | ---: |
| 10 universities × 5,000 graduates/year | 50,000 graduates |
| 2 transcript requests each | 100,000 deliveries/year |
| ₦15,000 assumed transcript fee | ₦1.5 billion gross institutional payment volume |
| ₦150 assumed platform fee per fulfilled delivery | ₦15 million annual platform revenue |

The ₦150 fee is an adoption-oriented assumption. These amounts are **not** actual revenue, contracted prices, a signed customer base or a forecast supported by traction. University transcript income and Transcripta platform income are different.

## X Layer and TapeOut evidence

The historical X Layer mainnet run used **8,803,145 gas**, costing **0.000176062908803145 OKB** at the captured 20,000,001 wei gas price, including funding and deployment. It also transferred **0.0001 OKB** as a vault application payment; this is not a network fee or Naira settlement. The [paid delivery receipt](https://www.oklink.com/x-layer/evm/tx/0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5) emitted a successful policy and authorization event. These are measured historical facts, not a per-delivery projection for the refined vault.

The official X Layer processor is **0x69F663931209096037474d7C20402232E5C762cA**, circuit **47**, reached through adapter **0x9ca1F3Cf0B89bb9354Be03D58Ba53Ef137451129**. Each eligible delivery composes a four-condition AND using three official circuit calls. Read-only public checks on December 2 returned chain 196, factory cpuCount 477, isCPU true, circuitInfo(47) = (4,1,0,3), and eval(47,0x03) = 0x01. These calls did not broadcast. The older academic policy used independent TAP-02-compatible processor **0x3E13fCae01FF723856Fb25Dbea5c90400BF91d47**, circuits **1** and **2**. It is not official TapeOut. TapeRelay is not integrated.

An illustrative **unbatched** activity model counts one certification transaction for each of 50,000 previously registered records, one paid-request transaction for each of 100,000 deliveries and one delivery-authorization transaction for each request: **250,000 potential X Layer transactions annually**. The local vault has a separate registration transaction when a record is not already present, and recipient-key registration, corrections, retries and authority changes may add more. Batching or architecture changes could reduce counts. Three circuit-47 calls for each eligible delivery imply **300,000 official evaluations**. These are utilization assumptions, **not** actual traffic or direct TapeOut protocol revenue. Read-only /try eth_call evaluations generate no transaction fees. X Layer gas fees are network fees, not automatically OKX corporate revenue.

## Circuit creation economics and limits

The [TAP-02 draft](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md) distinguishes read-only eval/step from payable circuit creation. The deployed official processor returned TAPEOUT_FEE of **0.0013 OKB** in the December 2 read-only audit. The selected transistor contract **0x3FA393d3081AcCff9E7989619B688235F6d3EE3F** then reported mintPrice and protocolFee of **0.00066 OKB** each, supplyCap and minted both **2,100,000**. These volatile reads describe possible **future circuit fabrication**, not an evaluation charge. A custom official circuit would need resources, authorization/burn, applicable fee and gas. [TAP-10's deployment table](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-10.md#deployments) lists the factory, but does not guarantee a permissionless operation or a specific treasury beneficiary. No direct TapeOut revenue from our demonstrated evaluations has been established. Official TapeRelay adoption is conditional and not claimed.

[Technical receipts](TECHNICAL_EVIDENCE.md) · [dependency audit](TAPEOUT_DEPENDENCY_AUDIT.md) · [Nigeria sources](NIGERIA_CASE_STUDY.md).
