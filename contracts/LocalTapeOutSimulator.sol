// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Local-only TapeOut stand-in used for Anvil fork demonstrations.
/// @dev This contract deliberately does not claim to be a TapeOut deployment.
///      It records the real fork processor used as the source reference and
///      exposes the corrected sequential approval semantics to CredentialVault.
/// @dev Deprecated: retained only as historical source for earlier experiments.
///      The application, local demo and production contracts do not deploy or
///      reference this contract; use TapeOutCompatibleProcessor instead.
contract LocalTapeOutSimulator {
    uint256 public constant REQUIRED_NAND_TRANSISTORS = 15;
    uint256 public constant REQUIRED_LATCH_TRANSISTORS = 3;
    uint256 public constant CORRECTED_NETLIST_LENGTH = 117;

    address public immutable sourceProcessor;
    uint256 public immutable sourceCircuitId;

    bool public transistorAcquired;
    uint256 public nextCircuitId = 1000;
    uint256 public correctedCircuitId;
    bytes public correctedNetlist;

    event LocalTransistorsAcquired(
        uint256 nandCount,
        uint256 latchCount
    );
    event LocalCircuitTapedOut(
        uint256 indexed circuitId,
        bytes32 netlistHash,
        uint256 nandCount,
        uint256 latchCount
    );

    constructor(address sourceProcessor_, uint256 sourceCircuitId_) {
        require(sourceProcessor_ != address(0), "source processor required");
        sourceProcessor = sourceProcessor_;
        sourceCircuitId = sourceCircuitId_;
    }

    /// @notice Simulates acquiring the resources with free local fork state.
    /// @dev No token contract is called and no real transistor is purchased.
    function simulateTransistorAcquisition() external {
        require(!transistorAcquired, "local transistors already acquired");
        transistorAcquired = true;
        emit LocalTransistorsAcquired(
            REQUIRED_NAND_TRANSISTORS,
            REQUIRED_LATCH_TRANSISTORS
        );
    }

    /// @notice Simulates taping out the corrected LATCH circuit locally.
    /// @dev The supplied netlist is retained for inspection and must have the
    ///      expected encoded size from the corrected circuit artifact.
    function tapeOutCorrectedCircuit(
        bytes calldata netlist_
    ) external returns (uint256 circuitId_) {
        require(transistorAcquired, "local transistors not acquired");
        require(correctedCircuitId == 0, "local circuit already deployed");
        require(
            netlist_.length == CORRECTED_NETLIST_LENGTH,
            "unexpected corrected netlist length"
        );

        correctedNetlist = netlist_;
        correctedCircuitId = nextCircuitId++;

        emit LocalCircuitTapedOut(
            correctedCircuitId,
            keccak256(netlist_),
            REQUIRED_NAND_TRANSISTORS,
            REQUIRED_LATCH_TRANSISTORS
        );

        return correctedCircuitId;
    }

    /// @notice Metadata matching the local corrected circuit proof artifact.
    function circuitInfo(
        uint256 circuitId_
    ) external view returns (uint256 inputs, uint256 outputs, uint256 stateBits, uint256 gateCount) {
        require(circuitId_ == correctedCircuitId, "unknown local circuit");
        return (3, 1, 3, 18);
    }

    /// @notice Previous-state semantics for HOD, Dean and Registrar.
    ///
    /// H' = H OR H_req
    /// D' = D OR (D_req AND H)
    /// R' = R OR (R_req AND D AND H)
    /// Approved = H' AND D' AND R'
    ///
    /// The state and request are encoded in the low three bits of one byte:
    /// bit 0 = HOD, bit 1 = Dean, bit 2 = Registrar.
    function step(
        uint256 circuitId_,
        bytes calldata state,
        bytes calldata inputs
    ) external view returns (bytes memory newState, bytes memory outputs) {
        require(circuitId_ == correctedCircuitId, "unknown local circuit");
        require(state.length >= 1 && inputs.length >= 1, "one-byte encoding required");

        uint8 current = uint8(state[0]);
        uint8 request = uint8(inputs[0]);

        uint8 hod = current & 1;
        uint8 dean = (current >> 1) & 1;
        uint8 registrar = (current >> 2) & 1;

        uint8 hodRequest = request & 1;
        uint8 deanRequest = (request >> 1) & 1;
        uint8 registrarRequest = (request >> 2) & 1;

        uint8 nextHod = hod | hodRequest;
        uint8 nextDean = dean | (deanRequest & hod);
        uint8 nextRegistrar = registrar | (registrarRequest & dean & hod);
        uint8 next = nextHod | (nextDean << 1) | (nextRegistrar << 2);
        uint8 approved = next == 7 ? 1 : 0;

        return (abi.encodePacked(bytes1(next)), abi.encodePacked(bytes1(approved)));
    }
}
