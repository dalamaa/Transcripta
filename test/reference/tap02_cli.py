#!/usr/bin/env python3
"""Small dependency-free CLI used by the Foundry differential tests."""
from __future__ import annotations

import sys

from tap02_reference import beat, load, pack, unpack


def vector(netlist_hex: str, n_in: int, n_out: int, state_hex: str, inputs_hex: str) -> bytes:
    netlist = bytes.fromhex(netlist_hex.removeprefix("0x"))
    state = bytes.fromhex(state_hex.removeprefix("0x"))
    inputs = bytes.fromhex(inputs_hex.removeprefix("0x"))
    circuit = load(netlist, n_in, n_out, resolve=lambda _cpu, _cid: None)
    new_state, outputs = beat(circuit, unpack(state, circuit.n_state), unpack(inputs, circuit.n_in))
    return pack(new_state) + pack(outputs)


if __name__ == "__main__":
    if len(sys.argv) != 6:
        raise SystemExit("usage: tap02_cli.py NETLIST N_IN N_OUT STATE INPUTS")
    result = vector(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], sys.argv[5])
    sys.stdout.write("0x" + result.hex())
