# Independent TAP-02-compatible processor

> **Historical academic policy component.** Its role-ordered circuit was used by the earlier mainnet vault and is not a mandatory approval step in the refined transcript-first product. The official circuit-47 delivery policy remains the relevant current authorization gate. See [README](../README.md).

`contracts/TapeOutCompatibleProcessor.sol` implements the published TAP-02 netlist model as an independently deployed Solidity processor. It is not the official TapeOut factory or an official X Layer processor.

The implementation supports:

- `NAND`, `LATCH` and registered `REF` records;
- `nextId()`, `circuitInfo()`, `netlist()`, `eval()`, `step()` and caller-scoped `beat()`;
- append-only circuit registration and public netlist/metadata inspection;
- TAP-02 LSB-first packing and lenient input/state reads;
- an append-only factory with `isCPU`, `cpuCount` and `cpuAt` registration;
- a standard-shaped `tapeout(bytes,uint32,uint32)` entry point with an implementation-selected fee.

The implementation uses ordinary Solidity storage and documents explicit development limits: 100,000 netlist bytes, 20,000 elements, 131,072 signals, 131,072 state bits and 100,000 closure gates. Larger valid circuits fail closed for lack of implementation resources rather than returning a wrong result.

The academic artifact is 117 bytes, with `(nIn,nOut,nState,gateCount) = (3,1,3,18)`. Its previous-state equations are:

```text
H' = H OR H_req
D' = D OR (D_req AND H)
R' = R OR (R_req AND D AND H)
Approved = H' AND D' AND R'
```

`CredentialVault` owns canonical credential state and invokes `step()` for each authenticated institutional approval. The processor computes the transition; the vault validates monotonicity, exact one-role transitions and the output before persisting the returned state.

## Evidence

`test/TapeOutCompatibleProcessor.t.sol` passes 14 tests, including:

- all NAND truth-table cases;
- forward-feedback LATCH toggle behavior;
- REF composition;
- exhaustive academic state/input vectors (8 states × 8 requests);
- reachable transitions, simultaneous requests, repeated approvals and reset attempts;
- malformed/truncated/future-reference/cyclic/unknown-CPU netlists;
- lenient short/extra vector packing;
- resource-limit rejection;
- differential vectors against the MIT reference implementation copied at `test/reference/tap02_reference.py`.

The local X Layer fork demo also produced a real `STATICCALL` from `CredentialVault.approve()` to the compatible processor's `step()` selector `0xe8281a1a`. Delivery remains separately backed by the official forked processor `0x69F663931209096037474d7C20402232E5C762cA`, circuit `47`, through Transcripta’s `VerifiGateTapeOutAdapter`.

## Deployment

The gated deployment artifact is `script/DeployTapeOutCompatible.s.sol`. It refuses to broadcast unless `DEPLOYMENT_APPROVED=true` is set and reads the private key only from `DEPLOYER_PRIVATE_KEY`.

Dry-run/read-only gas evidence is available with:

```bash
node experiments/estimate-compatible-deployment-gas.mjs
```

The script never signs or broadcasts. USD conversion is emitted only when the operator supplies `OKB_USD`; a market price is not embedded in the repository.

The implementation has not been proven interoperable with official processors through `REF`: the independent factory only accepts CPUs registered in its own registry, and no compatibility claim is made without a live cross-factory registration test.
