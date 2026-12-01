// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title TAP-02-compatible circuit processor
/// @notice A self-contained, independently deployed implementation of the
///         published TAP-02 netlist format and beat semantics.
///
/// This contract is an independent implementation. It is not the official
/// TapeOut factory, does not mint official transistor tokens, and does not
/// claim to be an official X Layer processor. The TAP-02 specification is
/// CC0-1.0. This implementation is released under MIT.
///
/// The implementation intentionally uses ordinary Solidity storage rather
/// than SSTORE2 chunks. It is therefore suitable for development and public
/// testnet deployment, with the following documented implementation limits:
///   - netlist bytes: at most 100,000;
///   - decoded elements: at most 20,000;
///   - signals and state bits: at most 131,072;
///   - REF closure gate count: at most 100,000.
/// These are resource limits, not changes to TAP-02 semantics. A valid larger
/// circuit is rejected for lack of this implementation's resources rather
/// than evaluated incorrectly.

interface ITAP02Processor {
    function circuitInfo(uint256 circuitId)
        external
        view
        returns (uint32 nIn, uint32 nOut, uint32 nState, uint32 gateCount);

    function eval(uint256 circuitId, bytes calldata inputs) external view returns (bytes memory outputs);

    function step(uint256 circuitId, bytes calldata state, bytes calldata inputs)
        external
        view
        returns (bytes memory newState, bytes memory outputs);
}

interface ITAP02Factory {
    function isCPU(address cpu) external view returns (bool);
}

contract TapeOutCompatibleFactory {
    mapping(address => bool) public isCPU;
    address[] private _processors;

    event ProcessorCreated(address indexed processor, address indexed creator, string name, string symbol);

    function cpuCount() external view returns (uint256) {
        return _processors.length;
    }

    function cpuAt(uint256 index) external view returns (address) {
        return _processors[index];
    }

    /// @notice Permissionless creation of an independently operated processor.
    /// @dev The returned processor starts with no circuits and a zero tapeout
    ///      fee unless the caller chooses a fee for that processor.
    function createProcessor(
        string calldata name_,
        string calldata symbol_,
        string calldata story_,
        uint256 tapeoutFee_
    ) external returns (address processor) {
        processor = address(new TapeOutCompatibleProcessor(address(this), name_, symbol_, story_, tapeoutFee_));
        isCPU[processor] = true;
        _processors.push(processor);
        emit ProcessorCreated(processor, msg.sender, name_, symbol_);
    }
}

contract TapeOutCompatibleProcessor {
    uint8 private constant NAND = 0x00;
    uint8 private constant LATCH = 0x01;
    uint8 private constant REF = 0x02;

    uint256 public constant MAX_NETLIST_BYTES = 100_000;
    uint256 public constant MAX_ELEMENTS = 20_000;
    uint256 public constant MAX_SIGNALS = 131_072;
    uint256 public constant MAX_STATE_BITS = 131_072;
    uint256 public constant MAX_CLOSURE_GATES = 100_000;
    uint256 public constant MAX_PINS = 65_536;

    address public immutable factory;
    uint256 public immutable tapeoutFee;
    string public name;
    string public symbol;
    string public story;

    uint256 private _nextId = 1;

    struct Circuit {
        uint32 nIn;
        uint32 nOut;
        uint32 nState;
        uint32 gateCount;
        uint32 signalCount;
        uint32 elementCount;
        bytes netlist;
        bool exists;
    }

    struct EvalContext {
        uint8[] signals;
        bytes newState;
        uint32[] latchTargets;
        uint32[] latchBases;
        uint256 position;
        uint256 signalIndex;
        uint256 stateBase;
        uint256 latchCount;
    }

    mapping(uint256 => Circuit) private _circuits;
    mapping(uint256 => address) private _owners;
    mapping(address => uint256) private _balances;
    mapping(uint256 => address) private _tokenApprovals;
    mapping(address => mapping(address => bool)) private _operatorApprovals;
    mapping(address => mapping(address => mapping(uint256 => bytes))) private _states;

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
    event CircuitRegistered(
        uint256 indexed circuitId,
        address indexed owner,
        uint32 nIn,
        uint32 nOut,
        uint32 nState,
        uint32 gateCount,
        bytes32 netlistHash
    );

    error InvalidFactory();
    error TapeoutFee(uint256 expected, uint256 actual);
    error NetlistTooLarge();
    error TooManyElements();
    error TooManySignals();
    error TooManyStateBits();
    error TooManyGates();
    error InvalidPins();
    error InvalidOutputs();
    error TooFewSignalsForOutputs();
    error BadOpcode(uint8 opcode, uint256 offset);
    error TruncatedRecord(uint256 offset);
    error FutureSignal(uint256 signal, uint256 firstOutput);
    error LatchTargetOutOfRange(uint256 signal, uint256 signalCount);
    error RefTargetNotRegistered(address cpu);
    error RefCircuitMissing(address cpu, uint256 circuitId);
    error RefPinMismatch(uint32 targetInputs, uint32 targetOutputs, uint256 suppliedInputs, uint256 suppliedOutputs);
    error RefTooLarge(uint32 stateBits);
    error CircuitMissing(uint256 circuitId);
    error StatefulCircuit(uint256 circuitId);
    error OutputLengthMismatch(uint256 expected, uint256 actual);
    error StateLengthMismatch(uint256 expected, uint256 actual);
    error Unauthorized(address caller);
    error InvalidRecipient();
    error InvalidApproval();
    error InvalidTransfer();

    constructor(
        address factory_,
        string memory name_,
        string memory symbol_,
        string memory story_,
        uint256 tapeoutFee_
    ) {
        if (factory_ == address(0)) revert InvalidFactory();
        factory = factory_;
        name = name_;
        symbol = symbol_;
        story = story_;
        tapeoutFee = tapeoutFee_;
    }

    function nextId() external view returns (uint256) {
        return _nextId;
    }

    function circuitInfo(uint256 circuitId)
        external
        view
        returns (uint32 nIn, uint32 nOut, uint32 nState, uint32 gateCount)
    {
        Circuit storage circuit = _circuit(circuitId);
        return (circuit.nIn, circuit.nOut, circuit.nState, circuit.gateCount);
    }

    function netlist(uint256 circuitId) external view returns (bytes memory) {
        return _circuit(circuitId).netlist;
    }

    function registerCircuit(bytes calldata netlist_, uint32 nIn, uint32 nOut)
        external
        returns (uint256 circuitId)
    {
        circuitId = _register(netlist_, nIn, nOut, msg.sender);
    }

    /// @notice TAP-02-shaped registration entry point. This implementation's
    ///      fee is chosen when its processor is created and defaults to zero.
    function tapeout(bytes calldata netlist_, uint32 nIn, uint32 nOut)
        external
        payable
        returns (uint256 circuitId)
    {
        if (msg.value != tapeoutFee) revert TapeoutFee(tapeoutFee, msg.value);
        circuitId = _register(netlist_, nIn, nOut, msg.sender);
    }

    function eval(uint256 circuitId, bytes calldata inputs) external view returns (bytes memory outputs) {
        Circuit storage circuit = _circuit(circuitId);
        if (circuit.nState != 0) revert StatefulCircuit(circuitId);
        (, outputs) = _evaluate(circuit, bytes(""), inputs);
    }

    function step(uint256 circuitId, bytes calldata state, bytes calldata inputs)
        external
        view
        returns (bytes memory newState, bytes memory outputs)
    {
        Circuit storage circuit = _circuit(circuitId);
        (newState, outputs) = _evaluate(circuit, state, inputs);
    }

    /// @notice TAP-02 stateful convenience call. State is isolated by caller,
    ///      processor and circuit. It is not used by CredentialVault, which
    ///      deliberately persists canonical state itself.
    function beat(address cpu, uint256 circuitId, bytes calldata inputs)
        external
        returns (bytes memory newState, bytes memory outputs)
    {
        if (!ITAP02Factory(factory).isCPU(cpu)) revert RefTargetNotRegistered(cpu);
        (, , uint32 nState, ) = ITAP02Processor(cpu).circuitInfo(circuitId);
        bytes memory state = _states[msg.sender][cpu][circuitId];
        (newState, outputs) = ITAP02Processor(cpu).step(circuitId, state, inputs);
        uint256 expectedStateBytes = _packedLength(nState);
        if (newState.length != expectedStateBytes) revert StateLengthMismatch(expectedStateBytes, newState.length);
        _states[msg.sender][cpu][circuitId] = newState;
    }

    function stateOf(address account, address cpu, uint256 circuitId) external view returns (bytes memory) {
        return _states[account][cpu][circuitId];
    }

    function ownerOf(uint256 tokenId) public view returns (address) {
        _circuit(tokenId);
        return _owners[tokenId];
    }

    function balanceOf(address account) external view returns (uint256) {
        if (account == address(0)) revert InvalidRecipient();
        return _balances[account];
    }

    function getApproved(uint256 tokenId) external view returns (address) {
        _circuit(tokenId);
        return _tokenApprovals[tokenId];
    }

    function isApprovedForAll(address account, address operator) external view returns (bool) {
        return _operatorApprovals[account][operator];
    }

    function approve(address approved, uint256 tokenId) external {
        address tokenOwner = ownerOf(tokenId);
        if (msg.sender != tokenOwner && !_operatorApprovals[tokenOwner][msg.sender]) revert Unauthorized(msg.sender);
        _tokenApprovals[tokenId] = approved;
        emit Approval(tokenOwner, approved, tokenId);
    }

    function setApprovalForAll(address operator, bool approved) external {
        if (operator == address(0)) revert InvalidRecipient();
        _operatorApprovals[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    function transferFrom(address from, address to, uint256 tokenId) public {
        if (to == address(0)) revert InvalidRecipient();
        address tokenOwner = ownerOf(tokenId);
        if (tokenOwner != from) revert InvalidTransfer();
        if (
            msg.sender != tokenOwner &&
            msg.sender != _tokenApprovals[tokenId] &&
            !_operatorApprovals[tokenOwner][msg.sender]
        ) revert Unauthorized(msg.sender);
        _tokenApprovals[tokenId] = address(0);
        _balances[from] -= 1;
        _balances[to] += 1;
        _owners[tokenId] = to;
        emit Approval(from, address(0), tokenId);
        emit Transfer(from, to, tokenId);
    }

    function _register(bytes calldata netlist_, uint32 nIn, uint32 nOut, address circuitOwner)
        internal
        returns (uint256 circuitId)
    {
        if (netlist_.length > MAX_NETLIST_BYTES) revert NetlistTooLarge();
        if (nIn > MAX_PINS || nOut == 0 || nOut > MAX_PINS) revert InvalidPins();

        (uint32 signalCount, uint32 elementCount) = _scanRecords(netlist_, nIn);
        if (elementCount > MAX_ELEMENTS) revert TooManyElements();
        if (signalCount > MAX_SIGNALS) revert TooManySignals();
        if (uint256(signalCount) - 2 - nIn < nOut) revert TooFewSignalsForOutputs();

        (uint32 stateBits, uint32 gateCount) = _validateRecords(netlist_, nIn, signalCount);
        if (stateBits > MAX_STATE_BITS) revert TooManyStateBits();
        if (gateCount > MAX_CLOSURE_GATES) revert TooManyGates();

        circuitId = _nextId++;
        _storeCircuit(circuitId, netlist_, nIn, nOut, stateBits, gateCount, signalCount, elementCount, circuitOwner);
    }

    function _storeCircuit(
        uint256 circuitId,
        bytes calldata netlist_,
        uint32 nIn,
        uint32 nOut,
        uint32 stateBits,
        uint32 gateCount,
        uint32 signalCount,
        uint32 elementCount,
        address circuitOwner
    ) internal {
        Circuit storage circuit = _circuits[circuitId];
        circuit.nIn = nIn;
        circuit.nOut = nOut;
        circuit.nState = stateBits;
        circuit.gateCount = gateCount;
        circuit.signalCount = signalCount;
        circuit.elementCount = elementCount;
        circuit.netlist = netlist_;
        circuit.exists = true;
        _owners[circuitId] = circuitOwner;
        _balances[circuitOwner] += 1;
        emit Transfer(address(0), circuitOwner, circuitId);
        emit CircuitRegistered(circuitId, circuitOwner, nIn, nOut, stateBits, gateCount, keccak256(netlist_));
    }

    function _scanRecords(bytes calldata data, uint32 nIn)
        internal
        pure
        returns (uint32 signalCount, uint32 elementCount)
    {
        uint256 p;
        uint256 signals = 2 + uint256(nIn);
        while (p < data.length) {
            if (elementCount >= MAX_ELEMENTS) revert TooManyElements();
            uint8 opcode = uint8(data[p]);
            p += 1;
            if (opcode == NAND) {
                if (p + 6 > data.length) revert TruncatedRecord(p - 1);
                p += 6;
                signals += 1;
            } else if (opcode == LATCH) {
                if (p + 3 > data.length) revert TruncatedRecord(p - 1);
                p += 3;
                signals += 1;
            } else if (opcode == REF) {
                if (p + 30 > data.length) revert TruncatedRecord(p - 1);
                uint8 nIns = uint8(data[p + 28]);
                uint8 nOuts = uint8(data[p + 29]);
                p += 30;
                uint256 pinsBytes = uint256(nIns) * 3;
                if (p + pinsBytes > data.length) revert TruncatedRecord(p - 1);
                p += pinsBytes;
                signals += nOuts;
            } else {
                revert BadOpcode(opcode, p - 1);
            }
            elementCount += 1;
            if (signals > MAX_SIGNALS) revert TooManySignals();
        }
        signalCount = uint32(signals);
    }

    function _validateRecords(bytes calldata data, uint32 nIn, uint32 signalCount)
        internal
        view
        returns (uint32 stateBits, uint32 gateCount)
    {
        uint256 p;
        uint256 firstOutput = 2 + uint256(nIn);
        uint256 state;
        uint256 gates;
        while (p < data.length) {
            uint8 opcode = uint8(data[p]);
            p += 1;
            if (opcode == NAND) {
                uint256 a = _readU24Calldata(data, p);
                uint256 b = _readU24Calldata(data, p + 3);
                if (a >= firstOutput) revert FutureSignal(a, firstOutput);
                if (b >= firstOutput) revert FutureSignal(b, firstOutput);
                p += 6;
                firstOutput += 1;
                gates += 1;
            } else if (opcode == LATCH) {
                uint256 d = _readU24Calldata(data, p);
                if (d >= signalCount) revert LatchTargetOutOfRange(d, signalCount);
                p += 3;
                firstOutput += 1;
                state += 1;
                gates += 1;
            } else {
                address cpu = _readAddressCalldata(data, p);
                uint256 cid = _readU64Calldata(data, p + 20);
                uint8 nIns = uint8(data[p + 28]);
                uint8 nOuts = uint8(data[p + 29]);
                p += 30;
                if (!ITAP02Factory(factory).isCPU(cpu)) revert RefTargetNotRegistered(cpu);
                (uint32 targetIn, uint32 targetOut, uint32 targetState, uint32 targetGates) =
                    _targetInfo(cpu, cid);
                if (targetIn != nIns || targetOut != nOuts) {
                    revert RefPinMismatch(targetIn, targetOut, nIns, nOuts);
                }
                if (targetState > (1 << 24)) revert RefTooLarge(targetState);
                for (uint256 i; i < nIns; ++i) {
                    uint256 pin = _readU24Calldata(data, p + i * 3);
                    if (pin >= firstOutput) revert FutureSignal(pin, firstOutput);
                }
                p += uint256(nIns) * 3;
                firstOutput += nOuts;
                state += targetState;
                gates += targetGates;
            }
            if (firstOutput > MAX_SIGNALS || state > MAX_STATE_BITS || gates > MAX_CLOSURE_GATES) {
                revert TooManySignals();
            }
        }
        stateBits = uint32(state);
        gateCount = uint32(gates);
    }

    function _targetInfo(address cpu, uint256 circuitId)
        internal
        view
        returns (uint32 targetIn, uint32 targetOut, uint32 targetState, uint32 targetGates)
    {
        try ITAP02Processor(cpu).circuitInfo(circuitId) returns (
            uint32 nIn,
            uint32 nOut,
            uint32 nState,
            uint32 gateCount
        ) {
            return (nIn, nOut, nState, gateCount);
        } catch {
            revert RefCircuitMissing(cpu, circuitId);
        }
    }

    function _evaluate(Circuit storage circuit, bytes memory state, bytes memory inputs)
        internal
        view
        returns (bytes memory newState, bytes memory outputs)
    {
        EvalContext memory context;
        context.signals = new uint8[](circuit.signalCount);
        context.signals[1] = 1;
        context.signalIndex = 2 + circuit.nIn;
        for (uint256 i; i < circuit.nIn; ++i) {
            context.signals[2 + i] = _getBit(inputs, i);
        }

        context.newState = new bytes(_packedLength(circuit.nState));
        context.latchTargets = new uint32[](circuit.nState);
        context.latchBases = new uint32[](circuit.nState);
        while (context.position < circuit.netlist.length) {
            uint8 opcode = uint8(circuit.netlist[context.position]);
            context.position += 1;
            if (opcode == NAND) {
                _evaluateNand(circuit, context);
            } else if (opcode == LATCH) {
                _evaluateLatch(circuit, context, state);
            } else {
                _evaluateRef(circuit, context, state);
            }
        }

        // TAP-02 writes every LATCH state bit only after all elements have
        // observed the previous state. This is what permits forward feedback
        // references such as q' = q XOR enable.
        for (uint256 i; i < context.latchCount; ++i) {
            _setBit(context.newState, context.latchBases[i], context.signals[context.latchTargets[i]]);
        }

        newState = context.newState;
        outputs = new bytes(_packedLength(circuit.nOut));
        uint256 firstOutput = uint256(circuit.signalCount) - circuit.nOut;
        for (uint256 i; i < circuit.nOut; ++i) {
            _setBit(outputs, i, context.signals[firstOutput + i]);
        }
    }

    function _evaluateNand(Circuit storage circuit, EvalContext memory context) private view {
        uint256 a = _readU24(circuit.netlist, context.position);
        uint256 b = _readU24(circuit.netlist, context.position + 3);
        context.signals[context.signalIndex] = 1 - (context.signals[a] & context.signals[b]);
        context.position += 6;
        context.signalIndex += 1;
    }

    function _evaluateLatch(Circuit storage circuit, EvalContext memory context, bytes memory state) private view {
        uint256 target = _readU24(circuit.netlist, context.position);
        context.signals[context.signalIndex] = _getBit(state, context.stateBase);
        context.position += 3;
        context.latchTargets[context.latchCount] = uint32(target);
        context.latchBases[context.latchCount] = uint32(context.stateBase);
        context.latchCount += 1;
        context.signalIndex += 1;
        context.stateBase += 1;
    }

    function _evaluateRef(Circuit storage circuit, EvalContext memory context, bytes memory state) private view {
        address cpu = _readAddress(circuit.netlist, context.position);
        uint256 circuitId = _readU64(circuit.netlist, context.position + 20);
        uint8 nIns = uint8(circuit.netlist[context.position + 28]);
        uint8 nOuts = uint8(circuit.netlist[context.position + 29]);
        context.position += 30;
        bytes memory subInputs = new bytes(_packedLength(nIns));
        for (uint256 i; i < nIns; ++i) {
            uint256 pin = _readU24(circuit.netlist, context.position + i * 3);
            _setBit(subInputs, i, context.signals[pin]);
        }
        context.position += uint256(nIns) * 3;

        (, , uint32 targetState, ) = ITAP02Processor(cpu).circuitInfo(circuitId);
        bytes memory subState = _sliceBits(state, context.stateBase, targetState);
        bytes memory subNewState;
        bytes memory subOutputs;
        if (targetState == 0) {
            subOutputs = ITAP02Processor(cpu).eval(circuitId, subInputs);
            subNewState = new bytes(0);
        } else {
            (subNewState, subOutputs) = ITAP02Processor(cpu).step(circuitId, subState, subInputs);
        }
        if (subOutputs.length != _packedLength(nOuts)) {
            revert OutputLengthMismatch(_packedLength(nOuts), subOutputs.length);
        }
        if (subNewState.length != _packedLength(targetState)) {
            revert StateLengthMismatch(_packedLength(targetState), subNewState.length);
        }
        for (uint256 i; i < nOuts; ++i) {
            context.signals[context.signalIndex + i] = _getBit(subOutputs, i);
        }
        for (uint256 i; i < targetState; ++i) {
            _setBit(context.newState, context.stateBase + i, _getBit(subNewState, i));
        }
        context.signalIndex += nOuts;
        context.stateBase += targetState;
    }

    function _sliceBits(bytes memory source, uint256 start, uint256 length) private pure returns (bytes memory result) {
        result = new bytes(_packedLength(length));
        for (uint256 i; i < length; ++i) {
            _setBit(result, i, _getBit(source, start + i));
        }
    }

    function _circuit(uint256 circuitId) private view returns (Circuit storage circuit) {
        circuit = _circuits[circuitId];
        if (!circuit.exists) revert CircuitMissing(circuitId);
    }

    function _readU24(bytes memory data, uint256 offset) private pure returns (uint256) {
        return (uint256(uint8(data[offset])) << 16) | (uint256(uint8(data[offset + 1])) << 8) | uint8(data[offset + 2]);
    }

    function _readU24Calldata(bytes calldata data, uint256 offset) private pure returns (uint256) {
        return (uint256(uint8(data[offset])) << 16) | (uint256(uint8(data[offset + 1])) << 8) | uint8(data[offset + 2]);
    }

    function _readU64(bytes memory data, uint256 offset) private pure returns (uint256 value) {
        for (uint256 i; i < 8; ++i) value = (value << 8) | uint8(data[offset + i]);
    }

    function _readU64Calldata(bytes calldata data, uint256 offset) private pure returns (uint256 value) {
        for (uint256 i; i < 8; ++i) value = (value << 8) | uint8(data[offset + i]);
    }

    function _readAddress(bytes memory data, uint256 offset) private pure returns (address result) {
        assembly ("memory-safe") {
            result := shr(96, mload(add(add(data, 0x20), offset)))
        }
    }

    function _readAddressCalldata(bytes calldata data, uint256 offset) private pure returns (address result) {
        assembly ("memory-safe") {
            result := shr(96, calldataload(add(data.offset, offset)))
        }
    }

    function _getBit(bytes memory data, uint256 index) private pure returns (uint8) {
        uint256 byteIndex = index >> 3;
        if (byteIndex >= data.length) return 0;
        return (uint8(data[byteIndex]) >> (index & 7)) & 1;
    }

    function _setBit(bytes memory data, uint256 index, uint8 value) private pure {
        uint256 byteIndex = index >> 3;
        if (value == 0) {
            data[byteIndex] = bytes1(uint8(uint256(uint8(data[byteIndex])) & ~(uint256(1) << (index & 7))));
        } else {
            data[byteIndex] = bytes1(uint8(uint256(uint8(data[byteIndex])) | (uint256(1) << (index & 7))));
        }
    }

    function _packedLength(uint256 bits) private pure returns (uint256) {
        return (bits + 7) / 8;
    }
}
