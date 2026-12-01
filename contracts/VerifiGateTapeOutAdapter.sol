// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ITapeOutCombinational {
    function eval(uint256 circuitId, bytes calldata inputs) external view returns (bytes memory outputs);
}

/// @notice Minimal fail-closed application adapter for verified TapeOut circuits.
/// @dev Circuit 47 is F(A,B,C,D) = (A AND B) OR (C AND D). The composed path
/// evaluates it three times to implement a four-input AND without deployment of
/// a new circuit. The calls remain read-only; this contract is an application
/// adapter, not TapeOut-native circuit composition.
contract VerifiGateTapeOutAdapter {
    error Unauthorized(address caller);
    error InvalidInputLength(uint256 actualLength);
    error InvalidInputBits(uint8 input);
    error ProcessorFailure();
    error InvalidProcessorOutput(bytes output);
    error PolicyDenied(bytes output);

    address public immutable processor;
    uint256 public immutable circuitId;
    address public immutable authorizedCaller;

    constructor(address processor_, uint256 circuitId_, address authorizedCaller_) {
        require(processor_ != address(0), "processor=0");
        require(authorizedCaller_ != address(0), "caller=0");
        processor = processor_;
        circuitId = circuitId_;
        authorizedCaller = authorizedCaller_;
    }

    /// @notice Evaluate the configured circuit and accept only an exact 0x01 output.
    /// @return allowed True only when the processor returns one byte equal to 0x01.
    function enforce(bytes calldata inputs) external view returns (bool allowed) {
        if (msg.sender != authorizedCaller) revert Unauthorized(msg.sender);
        if (inputs.length != 1) revert InvalidInputLength(inputs.length);

        bytes memory outputs = _eval(bytes1(inputs[0]));

        if (outputs.length != 1) revert InvalidProcessorOutput(outputs);
        if (outputs[0] != 0x01) revert PolicyDenied(outputs);
        return true;
    }

    /// @notice Evaluate F(A,B,0,0), F(C,D,0,0), then F(X,Y,0,0).
    /// @dev The input byte is packed as A=bit0, B=bit1, C=bit2, D=bit3.
    ///      Only bits 0..3 are accepted; each processor call receives one byte.
    function enforceComposedAnd(bytes calldata inputs) external view returns (bool allowed) {
        if (msg.sender != authorizedCaller) revert Unauthorized(msg.sender);
        if (inputs.length != 1) revert InvalidInputLength(inputs.length);

        allowed = _evaluateComposedAnd(inputs);
        if (!allowed) revert PolicyDenied(abi.encodePacked(bytes1(uint8(0))));
        return true;
    }

    /// @notice Evaluate the composed policy and return false for a valid
    /// negative policy decision. Processor failures and malformed outputs
    /// still revert, so callers can distinguish denial from infrastructure
    /// failure while preserving fail-closed behavior.
    function evaluateComposedAnd(bytes calldata inputs) external view returns (bool allowed) {
        if (msg.sender != authorizedCaller) revert Unauthorized(msg.sender);
        if (inputs.length != 1) revert InvalidInputLength(inputs.length);
        return _evaluateComposedAnd(inputs);
    }

    function _evaluateComposedAnd(bytes calldata inputs) internal view returns (bool allowed) {
        uint8 packed = uint8(inputs[0]);
        if ((packed & 0xf0) != 0) revert InvalidInputBits(packed);

        uint8 x = _evalBit(packed & 0x03);
        uint8 y = _evalBit((packed >> 2) & 0x03);
        uint8 z = _evalBit(x | (y << 1));
        return z == 0x01;
    }

    function _evalBit(uint8 packed) internal view returns (uint8) {
        bytes memory outputs = _eval(bytes1(packed));
        if (outputs.length != 1) revert InvalidProcessorOutput(outputs);
        uint8 output = uint8(outputs[0]);
        if (output > 1) revert InvalidProcessorOutput(outputs);
        return output;
    }

    function _eval(bytes1 inputs) internal view returns (bytes memory outputs) {
        try ITapeOutCombinational(processor).eval(circuitId, abi.encodePacked(inputs)) returns (bytes memory result) {
            return result;
        } catch {
            revert ProcessorFailure();
        }
    }
}
