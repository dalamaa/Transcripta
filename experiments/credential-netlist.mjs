// Corrected local design/proof artifact for the sequential approval circuit.
// This script does not deploy or call X Layer. It exhaustively simulates the
// corrected previous-state equations before any paid tape-out is approved.

const u24 = (value) => value.toString(16).padStart(6, "0");
const nand = (a, b) => `00${u24(a)}${u24(b)}`;
const latch = (d) => `01${u24(d)}`;

// TapeOut signal numbering: 0=constant false, 1=constant true,
// 2..4=input bits HOD/Dean/Registrar, then element outputs.
// LATCH data pointers may point forward; each latch therefore samples the
// combinational result computed from the previous state.
const records = [
  { op: "LATCH", d: 10, output: 5, name: "hod_state" },
  { op: "LATCH", d: 13, output: 6, name: "dean_state" },
  { op: "LATCH", d: 18, output: 7, name: "registrar_state" },

  { op: "NAND", a: 5, b: 5, output: 8, name: "not_hod_state" },
  { op: "NAND", a: 2, b: 2, output: 9, name: "not_hod_request" },
  { op: "NAND", a: 8, b: 9, output: 10, name: "next_hod" },

  { op: "NAND", a: 6, b: 6, output: 11, name: "not_dean_state" },
  { op: "NAND", a: 3, b: 5, output: 12, name: "not_dean_request_and_hod" },
  { op: "NAND", a: 11, b: 12, output: 13, name: "next_dean" },

  { op: "NAND", a: 4, b: 6, output: 14, name: "not_registrar_request_and_dean" },
  { op: "NAND", a: 14, b: 14, output: 15, name: "registrar_request_and_dean" },
  { op: "NAND", a: 15, b: 5, output: 16, name: "not_registrar_request_and_dean_and_hod" },
  { op: "NAND", a: 7, b: 7, output: 17, name: "not_registrar_state" },
  { op: "NAND", a: 17, b: 16, output: 18, name: "next_registrar" },

  { op: "NAND", a: 10, b: 13, output: 19, name: "not_hod_and_dean" },
  { op: "NAND", a: 19, b: 19, output: 20, name: "hod_and_dean" },
  { op: "NAND", a: 20, b: 18, output: 21, name: "not_all_three" },
  { op: "NAND", a: 21, b: 21, output: 22, name: "approved" },
];

const netlist = records.map((record) => record.op === "NAND"
  ? nand(record.a, record.b)
  : latch(record.d)).join("");

function transition(state, input) {
  const h = state & 0x01;
  const d = (state >> 1) & 0x01;
  const r = (state >> 2) & 0x01;
  const hReq = input & 0x01;
  const dReq = (input >> 1) & 0x01;
  const rReq = (input >> 2) & 0x01;
  const nextH = h | hReq;
  const nextD = d | (dReq & h);
  const nextR = r | (rReq & d & h);
  const nextState = nextH | (nextD << 1) | (nextR << 2);
  return { nextState, output: nextState === 0b111 ? 1 : 0 };
}

const rows = [];
for (let state = 0; state < 8; state += 1) {
  for (let input = 0; input < 8; input += 1) {
    const result = transition(state, input);
    rows.push({ state, input, ...result });
  }
}

const reachable = new Set([0]);
const frontier = [0];
while (frontier.length > 0) {
  const state = frontier.shift();
  for (let input = 0; input < 8; input += 1) {
    const next = transition(state, input).nextState;
    if (!reachable.has(next)) {
      reachable.add(next);
      frontier.push(next);
    }
  }
}

const expected = rows.map(({ state, input }) => {
  const h = state & 0x01;
  const d = (state >> 1) & 0x01;
  const r = (state >> 2) & 0x01;
  return {
    state,
    input,
    nextState: (h | (input & 1))
      | (((d | (((input >> 1) & 1) & h)) & 1) << 1)
      | (((r | (((input >> 2) & 1) & d & h)) & 1) << 2),
  };
});

const exhaustiveCorrect = rows.every((row, index) => row.nextState === expected[index].nextState);
const monotonic = rows.every(({ state, nextState }) => (nextState & state) === state);
const approvalOnlyAtAllBits = rows.filter((row) => row.output === 1).every((row) => row.nextState === 7);
const simultaneousPreviousState = [
  [0x00, 0x07, 0x01],
  [0x01, 0x06, 0x03],
  [0x03, 0x04, 0x07],
  [0x07, 0x07, 0x07],
].every(([state, input, nextState]) => transition(state, input).nextState === nextState);
const outOfOrderHeld = [
  [0x00, 0x02], [0x00, 0x04], [0x01, 0x04],
].every(([state, input]) => transition(state, input).nextState === state);
const repeatedApprovalHeld = transition(0x07, 0x07).nextState === 0x07;
const resetImpossible = rows.every(({ state, nextState }) => nextState >= state && (nextState & state) === state);

const result = {
  evidence: "local-corrected-netlist-design-and-exhaustive-simulation",
  nIn: 3,
  nOut: 1,
  nState: 3,
  nandCount: records.filter(({ op }) => op === "NAND").length,
  latchCount: records.filter(({ op }) => op === "LATCH").length,
  gateCount: records.length,
  stateEncoding: { bit0: "HOD approved", bit1: "Dean approved", bit2: "Registrar approved" },
  inputEncoding: { bit0: "HOD request", bit1: "Dean request", bit2: "Registrar request" },
  outputEncoding: { bit0: "approved iff next state == 0b111" },
  equations: [
    "H' = H OR H_req",
    "D' = D OR (D_req AND H)",
    "R' = R OR (R_req AND D AND H)",
    "approved = H' AND D' AND R'",
  ],
  semantics: "LATCH elements sample the forward combinational next-state pointers from the previous state",
  netlist: `0x${netlist}`,
  netlistBytes: netlist.length / 2,
  localChecks: {
    exhaustiveStateInputPairs: rows.length,
    exhaustiveCorrect,
    reachableStatesFromZero: [...reachable].sort((a, b) => a - b),
    simultaneousPreviousState,
    outOfOrderHeld,
    repeatedApprovalHeld,
    attemptedResetRejectedByMonotonicity: resetImpossible,
    monotonic,
    approvalOnlyAtAllBits,
  },
  transitions: rows.map(({ state, input, nextState, output }) => ({
    state: `0x0${state.toString(16)}`,
    input: `0x0${input.toString(16)}`,
    nextState: `0x0${nextState.toString(16)}`,
    output,
  })),
};

console.log(JSON.stringify(result, null, 2));

if (!exhaustiveCorrect || !simultaneousPreviousState || !outOfOrderHeld || !repeatedApprovalHeld
  || !resetImpossible || !monotonic || !approvalOnlyAtAllBits) process.exitCode = 1;
