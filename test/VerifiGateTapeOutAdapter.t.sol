// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../contracts/VerifiGateTapeOutAdapter.sol";

contract MockTapeOutProcessor {
    bytes public output;
    bool public shouldRevert;
    bool public emulateOrOfPairs;

    function setOutput(bytes calldata output_) external {
        output = output_;
    }

    function setRevert(bool shouldRevert_) external {
        shouldRevert = shouldRevert_;
    }

    function setEmulateOrOfPairs(bool enabled) external {
        emulateOrOfPairs = enabled;
    }

    function eval(uint256, bytes calldata inputs) external view returns (bytes memory) {
        if (shouldRevert) revert("processor failed");
        if (emulateOrOfPairs) {
            uint8 value = uint8(inputs[0]);
            return abi.encodePacked(bytes1((value & 0x03) == 0x03 || (value & 0x0c) == 0x0c ? 0x01 : 0x00));
        }
        return output;
    }
}

contract VerifiGateTapeOutAdapterTest is Test {
    address internal constant AUTHORIZED = address(0xA11CE);
    address internal constant UNAUTHORIZED = address(0xBAD);
    MockTapeOutProcessor internal processor;
    VerifiGateTapeOutAdapter internal adapter;

    function setUp() public {
        processor = new MockTapeOutProcessor();
        adapter = new VerifiGateTapeOutAdapter(address(processor), 47, AUTHORIZED);
    }

    function testTrueOutputIsAccepted() public {
        processor.setOutput(hex"01");
        vm.prank(AUTHORIZED);
        assertTrue(adapter.enforce(hex"0f"));
    }

    function testFalseOutputIsDenied() public {
        processor.setOutput(hex"00");
        vm.prank(AUTHORIZED);
        vm.expectPartialRevert(VerifiGateTapeOutAdapter.PolicyDenied.selector);
        adapter.enforce(hex"00");
    }

    function testProcessorFailureIsDenied() public {
        processor.setRevert(true);
        vm.prank(AUTHORIZED);
        vm.expectPartialRevert(VerifiGateTapeOutAdapter.ProcessorFailure.selector);
        adapter.enforce(hex"00");
    }

    function testUnauthorizedCallerIsDenied() public {
        processor.setOutput(hex"01");
        vm.prank(UNAUTHORIZED);
        vm.expectPartialRevert(VerifiGateTapeOutAdapter.Unauthorized.selector);
        adapter.enforce(hex"0f");
    }

    function testInputMustBeOnePackedByte() public {
        processor.setOutput(hex"01");
        vm.prank(AUTHORIZED);
        vm.expectPartialRevert(VerifiGateTapeOutAdapter.InvalidInputLength.selector);
        adapter.enforce(hex"0001");
    }

    function testComposedPathImplementsFourInputAnd() public {
        processor.setEmulateOrOfPairs(true);
        for (uint8 mask = 0; mask < 16; mask++) {
            vm.prank(AUTHORIZED);
            if (mask == 0x0f) {
                assertTrue(adapter.enforceComposedAnd(abi.encodePacked(bytes1(mask))));
            } else {
                vm.expectPartialRevert(VerifiGateTapeOutAdapter.PolicyDenied.selector);
                adapter.enforceComposedAnd(abi.encodePacked(bytes1(mask)));
            }
        }
    }

    function testComposedPathRejectsHighInputBits() public {
        processor.setEmulateOrOfPairs(true);
        vm.prank(AUTHORIZED);
        vm.expectPartialRevert(VerifiGateTapeOutAdapter.InvalidInputBits.selector);
        adapter.enforceComposedAnd(hex"f0");
    }

    function testComposedPathProcessorFailureIsDenied() public {
        processor.setEmulateOrOfPairs(true);
        processor.setRevert(true);
        vm.prank(AUTHORIZED);
        vm.expectPartialRevert(VerifiGateTapeOutAdapter.ProcessorFailure.selector);
        adapter.enforceComposedAnd(hex"0f");
    }
}

/// @dev Optional X Layer fork test. Run with a Foundry RPC alias configured as
/// `xlayer`; this is a local fork only and does not broadcast to X Layer.
contract VerifiGateXLayerIntegrationTest is Test {
    address internal constant REAL_PROCESSOR = 0x69F663931209096037474d7C20402232E5C762cA;
    uint256 internal constant REAL_CIRCUIT_ID = 47;

    function testLiveCatalogCircuitIsCalledThroughAdapter() public {
        vm.createSelectFork(vm.envString("XLAYER_RPC_URL"));
        VerifiGateTapeOutAdapter adapter = new VerifiGateTapeOutAdapter(
            REAL_PROCESSOR,
            REAL_CIRCUIT_ID,
            address(this)
        );

        // This real circuit is the negative control (A&B) OR (C&D), not the
        // requested four-input AND. 0x03 therefore returns true on X Layer.
        assertTrue(adapter.enforce(hex"03"));
        vm.expectPartialRevert(VerifiGateTapeOutAdapter.PolicyDenied.selector);
        adapter.enforce(hex"00");
    }
}
