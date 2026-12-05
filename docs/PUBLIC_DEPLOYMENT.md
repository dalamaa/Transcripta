# Public X Layer deployment record

> **Historical deployment evidence (2026-12-01).** This is the earlier ordered-approval vault, not the refined transcript-first contract. HOD/Dean/Registrar actions below explain actual blockchain history; current Transcripta starts after a university's own academic approval. The newer certification, durable paid-request and destination-update methods are local only. See [README](../README.md) and [TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md). No new deployment is authorized by this record.

The reviewed deployment and fictional demonstration workflow were broadcast on
X Layer mainnet on 2026-12-01 within the approved `0.001 OKB` allocation. This
document keeps the reproducible commands and records the actual public result.

## Read-only quote captured

On 2026-12-01, the official X Layer mainnet RPC
`https://xlayerrpc.okx.com` returned:

| Field | Value |
| --- | ---: |
| Chain ID | `196` |
| Block queried | fresh read-only query |
| `eth_gasPrice` | `20,000,001 wei` |
| Gas price | `0.020000001 gwei` |
| `eth_maxPriorityFeePerGas` | `1 wei` |

The quote is volatile. Re-run `npm run compatible:estimate-gas` immediately
before any approved deployment. The script only calls `eth_estimateGas` and
never signs or broadcasts.

## Actual public run

The deployed public addresses are:

- Independent factory: `0x7430E66C296E5431E03f7965B39C661E62AdF68F`
- Independent processor: `0x3E13fCae01FF723856Fb25Dbea5c90400BF91d47`
- Academic base circuit: `1`
- Academic REF wrapper: `2`
- CredentialVault: `0xA0AF92b3dbd6C237ca71cD802Fb82Bb8DccBcAe9`
- Official delivery adapter: `0x9ca1F3Cf0B89bb9354Be03D58Ba53Ef137451129`
- Official TapeOut processor: `0x69F663931209096037474d7C20402232E5C762cA`
- Official TapeOut circuit: `47`

The complete transaction list, receipt status, policy event and browser proof
are in [TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md). The headline evidence is
the successful paid delivery transaction
`0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5`, which
emitted `DeliveryPolicyEvaluated` with input `0x0f`, `allowed=true`, and
version `8`. The public application is [transcripta.penipex.com](https://transcripta.penipex.com).

Actual public workflow totals were `8,803,145` gas and
`0.000176062908803145 OKB` in gas at `20,000,001 wei`. The recipient also paid
the configured `0.0001 OKB` delivery fee; it remains accrued in the vault and
was not withdrawn. Total workflow outlay including that application payment
was `0.000276062908803145 OKB`.

The deployment and on-chain workflow were signed with local encrypted Foundry
keystores. No private key or keystore was uploaded to the VPS or browser. The
hosted browser subsequently retrieved and decrypted the encrypted fictional
transcript from the two independent local relay replicas, including while the
university-service flag was unavailable. This storage is not official
TapeRelay.

## What is deployed in the workflow

The minimum TapeOut-first public workflow keeps both protocol boundaries:

1. `DeployVerifiGateMainnet.s.sol` deploys the independent TAP-02-compatible
   factory, processor and academic approval circuit.
2. The same script deploys `CredentialVault`, the official TapeOut adapter for
   official processor `0x69F663931209096037474d7C20402232E5C762cA`, circuit `47`,
   configures the adapter as the delivery policy, and creates one fictional
   credential.
3. `ApproveCredential.s.sol` is run once by each HOD, Dean and Registrar key.
4. `RequestDelivery.s.sol` is run by the credential recipient and sends the
   configured `0.0001 OKB` application payment.
5. `WithdrawPayments.s.sol` is optional revenue settlement.

The official factory is not required: circuit 47 is already registered on the
official processor. A second official-factory tapeout would be redundant for
this demo. `setIssuer` and `setInstitutionalWallets` are also redundant when
the constructor receives the final wallets; the all-in-one script uses the
constructor values. Only `setDeliveryPolicy` is required to connect the vault
to the official adapter. If a separate university issuer is supplied, the
deployment script adds one `setIssuer` transaction after the fictional demo
record is created.

## Gas evidence and cost model

The values below are actual public X Layer receipts from the run documented in
`TECHNICAL_EVIDENCE.md`, except where explicitly marked as an estimate or
optional local test value.

| Transaction | Gas | Evidence | Role |
| --- | ---: | --- | --- |
| Compatible factory deployment | 2,728,049 | public receipt | deployer |
| `factory.createProcessor` | 2,304,684 | public receipt | deployer |
| Base academic `processor.tapeout` | 262,051 | public receipt | deployer |
| REF wrapper `processor.tapeout` | 189,179 | public receipt | deployer |
| CredentialVault deployment | 1,814,987 | public receipt | deployer |
| Official TapeOut adapter deployment | 431,068 | public receipt | deployer |
| `setDeliveryPolicy` | 47,343 | public receipt | deployer |
| `createCredential` | 116,522 | public receipt | issuer/deployer |
| Issuer correction | 41,898 | public receipt | issuer |
| Recipient key registration | 51,397 | public receipt | recipient |
| HOD approval | 186,113 | public receipt | HOD |
| Dean approval | 188,301 | public receipt | Dean |
| Registrar approval | 190,515 | public receipt | Registrar |
| `requestDelivery` | 167,038 | public receipt with fact-derived inputs | recipient |
| `withdrawPayments` (optional) | 61,889 | successful local unit-test call trace | owner |

At the captured `20,000,001 wei` gas quote:

| Scenario | Gas | Gas cost | Application payment | Combined OKB |
| --- | ---: | ---: | ---: | ---: |
| Actual public run, including four funding transfers and correction | 8,803,145 | `0.000176062908803145` | `0.0001` | `0.000276062908803145` |
| Optional `withdrawPayments` (not run) | 61,889 | `0.000001237780061889` | — | add to gas only |

The payment is transferred to the vault and is not gas. USD is intentionally
not stated here because the quote is volatile; pass `OKB_USD` to the read-only
estimator if a current operator-supplied conversion is required.

The minimum total funding for the full one-credential demonstration is the
combined amount plus a safety margin for quote movement and gas-estimate
variation. A practical approval ceiling of `0.001 OKB` is more than the
measured public gas plus application payment of `0.000276062908803145 OKB`.
This is a historical funding result, not a request to fund or broadcast.

The minimum per-wallet split, if each actor funds its own transactions, is:

- deployer/issuer/owner: about `0.000159071 OKB` of gas, including optional withdrawal;
- HOD: about `0.000003723 OKB` of gas;
- Dean: about `0.000003767 OKB` of gas;
- Registrar: about `0.000003811 OKB` of gas;
- recipient: about `0.000004369 OKB` of gas plus the `0.0001 OKB` payment and one-time key registration.

These figures exclude a separately chosen safety buffer.

## Reproducible deployment commands

Keep private keys in the local encrypted keystores. Never put them in
`.env.example`, the frontend, source control, the VPS or chat. The deployment
scripts support Foundry's `--keystore` signer, so the primary procedure does
not require exporting a raw private key.

```sh
export XLAYER_RPC_URL=https://xlayerrpc.okx.com
export DEPLOYMENT_APPROVED=true
export USE_CLI_SIGNER=true
export WALLET_DIR=/Users/michaeltemmy/.transcripta/keystores
export DEPLOYER_WALLET=0x...               # public operator address only
export HOD_WALLET=0x...                    # public role addresses only
export DEAN_WALLET=0x...
export REGISTRAR_WALLET=0x...
export ISSUER_WALLET="$DEPLOYER_WALLET"   # optional; defaults to deployer
export DELIVERY_FEE_WEI=100000000000000     # 0.0001 OKB
export DEMO_CREDENTIAL_ID=0x...             # fictional bytes32
export DEMO_RECIPIENT=0x...
export DEMO_TRANSCRIPT_HASH=0x...           # fictional content hash

# Passwords are read from the local macOS Keychain and are never committed.
keystore_password() {
  security find-generic-password -a transcripta -s "transcripta-keystore-$1" -w
}

# Review only; no broadcast is performed by this command.
RPC_URL="$XLAYER_RPC_URL" CHAIN_ID=196 OKB_USD=83.23 npm run compatible:estimate-gas

# Optional account funding, from the operator keystore in this zero-budget demo.
# This is also gated and is not run during preparation.
export FUNDING_APPROVED=true
forge script script/FundDemoAccounts.s.sol:FundDemoAccounts \
  --rpc-url "$XLAYER_RPC_URL" --chain-id 196 --broadcast \
  --keystore "$WALLET_DIR/operator" \
  --password "$(keystore_password operator)"

# Do not rerun this against the already deployed public addresses.
forge script script/DeployVerifiGateMainnet.s.sol:DeployVerifiGateMainnet \
  --rpc-url "$XLAYER_RPC_URL" --chain-id 196 --broadcast \
  --keystore "$WALLET_DIR/operator" \
  --password "$(keystore_password operator)"

export CREDENTIAL_VAULT=0x...               # output of the deployment above
export ROLE_WALLET="$HOD_WALLET"
forge script script/ApproveCredential.s.sol:ApproveCredential \
  --rpc-url "$XLAYER_RPC_URL" --chain-id 196 --broadcast \
  --keystore "$WALLET_DIR/hod" \
  --password "$(keystore_password hod)"

# Repeat the approval command with Dean and Registrar keys.
export ROLE_WALLET="$DEAN_WALLET"
forge script script/ApproveCredential.s.sol:ApproveCredential \
  --rpc-url "$XLAYER_RPC_URL" --chain-id 196 --broadcast \
  --keystore "$WALLET_DIR/dean" \
  --password "$(keystore_password dean)"
export ROLE_WALLET="$REGISTRAR_WALLET"
forge script script/ApproveCredential.s.sol:ApproveCredential \
  --rpc-url "$XLAYER_RPC_URL" --chain-id 196 --broadcast \
  --keystore "$WALLET_DIR/registrar" \
  --password "$(keystore_password registrar)"

export RECIPIENT_KEY_ID=0x...               # SHA-256 domain-separated browser key id
export DEMO_DESTINATION=0x...               # nonzero bytes32 recipient destination
forge script script/RequestDelivery.s.sol:RequestDelivery \
  --rpc-url "$XLAYER_RPC_URL" --chain-id 196 --broadcast \
  --keystore "$WALLET_DIR/graduate" \
  --password "$(keystore_password graduate)"

export TREASURY_RECIPIENT=0x...
forge script script/WithdrawPayments.s.sol:WithdrawPayments \
  --rpc-url "$XLAYER_RPC_URL" --chain-id 196 --broadcast \
  --keystore "$WALLET_DIR/operator" \
  --password "$(keystore_password operator)"
```

The scripts refuse to run unless `DEPLOYMENT_APPROVED=true`. The successful run
saved each receipt, transaction hash, contract address and event log. The
recorded evidence is: factory/processor/circuit identifiers, vault and adapter
addresses, `CredentialCreated`, correction, three ordered `ApprovalRecorded`
events whose state ends at `0x07`, a `DeliveryAuthorized` event containing the
recipient, destination, transcript hash and chain-bound authorization id, and
the live official circuit-47 policy decision. `PaymentsWithdrawn` was not run;
the `0.0001 OKB` payment remains accrued in the vault.

## Public browser mode

The frozen customer-facing frontend now selects its chain from a deployment
manifest in `frontend/lib/deployment.ts`. Set these public variables after the
contracts exist:

```sh
cd frontend
cp .env.example .env.local
# Set NEXT_PUBLIC_NETWORK_MODE=mainnet and replace only public addresses:
# NEXT_PUBLIC_CREDENTIAL_VAULT_ADDRESS=0x...
# NEXT_PUBLIC_DEMO_CREDENTIAL_ID=0x...
# NEXT_PUBLIC_DEMO_RECIPIENT=0x...
# NEXT_PUBLIC_COMPATIBLE_PROCESSOR=0x...
# NEXT_PUBLIC_COMPATIBLE_CIRCUIT_ID=1
npm run build
npm run start -- --hostname 127.0.0.1 --port 3000
```

In public mode the browser uses the injected wallet connector. It never reads
private keys or the local Anvil mnemonic. The issuer check reads `issuer()`;
approval checks read `roleOf(address)` before the contract call; delivery checks
the connected wallet against the credential recipient and sends the exact
configured fee. All writes wait for a receipt, surface rejected/reverted
transactions, and expose an OKLink transaction link in the discreet status
notice. Recipient verification reads `credentialState`, `credentialDetails` and
`computeAuthorizationId` from the configured public RPC.

The existing encrypted storage abstraction remains the application server's
local encrypted relay. This is not TapeRelay integration. Public blockchain
verification is independent of university record availability, but encrypted
object availability still depends on the configured application server.

The browser workflow is:

1. Connect the university issuer wallet and issue a fictional transcript with
   the graduate recipient wallet address.
2. Connect the HOD wallet, then Dean wallet, then Registrar wallet and approve
   the same credential in order.
3. Connect the graduate wallet, enter a destination and confirm the nonzero
   delivery payment.
4. Open the generated verification reference. The recipient browser retrieves
   the encrypted envelope, decrypts it with its enrolled identity, checks the
   document hash and checks the public CredentialVault state and authorization.

Wallets must be switched in the browser between institutional accounts. The
contract remains the final authority; UI preflight checks do not replace it.

## Funding procedure and gas buffer

At the quoted gas price, a five-times gas buffer for the complete workflow,
including optional withdrawal, is:

| Account | Recommended balance | Purpose |
| --- | ---: | --- |
| deployer/issuer/owner | `0.000795350139767505 OKB` | five times deployment, configuration, credential and optional withdrawal gas |
| HOD | `0.000018611300930565 OKB` | five times HOD approval estimate |
| Dean | `0.000018830100941505 OKB` | five times Dean approval estimate |
| Registrar | `0.000019051500952575 OKB` | five times Registrar approval estimate |
| Graduate recipient | `0.000121843501092175 OKB` | five times key-registration plus delivery gas plus `0.0001 OKB` payment |

Four native account-funding transfers add an estimated `0.000001680000084 OKB`
at 21,000 gas each. Therefore the sponsor should hold approximately
`0.000975366543768325 OKB`; rounding to `0.001 OKB` is a reasonable operational
buffer. This is a calculation, not a request to fund.

The prepared [FundDemoAccounts.s.sol](../script/FundDemoAccounts.s.sol) script
uses those actor allocations and refuses to broadcast unless
`FUNDING_APPROVED=true`. Keep the encrypted keystores outside the browser,
repository, VPS and chat. The frontend needs only the public wallet addresses.

## Frontend configuration

`.env.example` now contains public-mode placeholders for chain `196`, the X
Layer RPC, the OKLink explorer, vault address, fictional credential, delivery
authorization and `0.0001 OKB` fee. No frontend key is required. Do not replace
the placeholders until public addresses exist. The current customer-facing
frontend remains frozen; this is deployment configuration only.

## Remaining limitations

- The independent processor is a separate implementation and must not be
  represented as the official TapeOut factory or official processor.
- The X Layer public RPC does not expose `debug_traceTransaction`; the evidence
  therefore uses mined receipts, emitted policy events, immutable adapter
  wiring, and live read-only processor calls rather than a node-native call tree.
- The storage layer remains the existing encrypted local-replica abstraction;
  this deployment does not claim official TapeRelay integration or geographic
  distribution.
- The public browser write path is prepared for injected wallets. The recorded
  public writes were executed by the approved encrypted Foundry keystores, and
  the hosted browser proof covered public reads, decryption, and verification.
