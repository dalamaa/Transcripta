// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../contracts/TapeOutCompatibleProcessor.sol";

contract TapeOutCompatibleProcessorTest is Test {
    TapeOutCompatibleFactory internal factory;
    TapeOutCompatibleProcessor internal processor;

    bytes internal constant NAND_NETLIST = hex"00000002000003";
    // LATCH q, followed by q XOR enable. The LATCH target (signal 7) is a
    // forward reference, which exercises TAP-02 previous-state semantics.
    bytes internal constant TOGGLE_NETLIST =
        hex"0100000700000003000002000000030000040000000200000400000005000006";
    bytes internal constant APPROVAL_NETLIST =
        hex"0100000a0100000d0100001200000005000005000000020000020000000800000900000006000006000000030000050000000b00000c000000040000060000000e00000e0000000f00000500000007000007000000110000100000000a00000d000000130000130000001400001200000015000015";

    function setUp() public {
        factory = new TapeOutCompatibleFactory();
        address processorAddress = factory.createProcessor("VerifiGate compatible", "VGCPU", "TAP-02 development processor", 0);
        processor = TapeOutCompatibleProcessor(processorAddress);
    }

    function testNandTruthTableAndMetadata() public {
        uint256 circuitId = processor.registerCircuit(NAND_NETLIST, 2, 1);
        (uint32 nIn, uint32 nOut, uint32 nState, uint32 gates) = processor.circuitInfo(circuitId);
        assertEq(nIn, 2);
        assertEq(nOut, 1);
        assertEq(nState, 0);
        assertEq(gates, 1);
        assertEq(processor.netlist(circuitId), NAND_NETLIST);

        assertEq(processor.eval(circuitId, hex"00"), hex"01");
        assertEq(processor.eval(circuitId, hex"01"), hex"01");
        assertEq(processor.eval(circuitId, hex"02"), hex"01");
        assertEq(processor.eval(circuitId, hex"03"), hex"00");
    }

    function testStandardTapeoutEntryPointAndExactFee() public {
        uint256 circuitId = processor.tapeout{value: 0}(NAND_NETLIST, 2, 1);
        assertEq(circuitId, 1);
        vm.expectRevert(
            abi.encodeWithSelector(TapeOutCompatibleProcessor.TapeoutFee.selector, uint256(0), uint256(1))
        );
        processor.tapeout{value: 1}(NAND_NETLIST, 2, 1);
    }

    function testToggleUsesPreviousStateAndForwardLatchTarget() public {
        uint256 circuitId = processor.registerCircuit(TOGGLE_NETLIST, 1, 1);
        (uint32 nIn, uint32 nOut, uint32 nState, uint32 gates) = processor.circuitInfo(circuitId);
        assertEq(nIn, 1);
        assertEq(nOut, 1);
        assertEq(nState, 1);
        assertEq(gates, 5);

        (bytes memory newState, bytes memory output) = processor.step(circuitId, hex"00", hex"00");
        assertEq(newState, hex"00");
        assertEq(output, hex"00");
        (newState, output) = processor.step(circuitId, newState, hex"01");
        assertEq(newState, hex"01");
        assertEq(output, hex"01");
        (newState, output) = processor.step(circuitId, newState, hex"01");
        assertEq(newState, hex"00");
        assertEq(output, hex"00");

        vm.expectRevert(abi.encodeWithSelector(TapeOutCompatibleProcessor.StatefulCircuit.selector, circuitId));
        processor.eval(circuitId, hex"00");
    }

    function testRefComposesRegisteredCircuit() public {
        uint256 baseId = processor.registerCircuit(NAND_NETLIST, 2, 1);
        bytes memory refNetlist = abi.encodePacked(
            bytes1(0x02),
            address(processor),
            bytes8(uint64(baseId)),
            bytes1(uint8(2)),
            bytes1(uint8(1)),
            bytes3(uint24(2)),
            bytes3(uint24(3))
        );
        uint256 refId = processor.registerCircuit(refNetlist, 2, 1);
        (uint32 nIn, uint32 nOut, uint32 nState, uint32 gates) = processor.circuitInfo(refId);
        assertEq(nIn, 2);
        assertEq(nOut, 1);
        assertEq(nState, 0);
        assertEq(gates, 1);
        assertEq(processor.eval(refId, hex"03"), hex"00");
        assertEq(processor.eval(refId, hex"01"), hex"01");
    }

    function testBeatPersistsCallerScopedState() public {
        uint256 circuitId = processor.registerCircuit(TOGGLE_NETLIST, 1, 1);
        (bytes memory state, bytes memory output) = processor.beat(address(processor), circuitId, hex"01");
        assertEq(state, hex"01");
        assertEq(output, hex"01");
        assertEq(processor.stateOf(address(this), address(processor), circuitId), hex"01");
        (state, output) = processor.beat(address(processor), circuitId, hex"01");
        assertEq(state, hex"00");
        assertEq(output, hex"00");
    }

    function testAcademicApprovalCircuitExhaustiveStateAndInputVectors() public {
        uint256 circuitId = processor.registerCircuit(APPROVAL_NETLIST, 3, 1);
        for (uint8 state = 0; state < 8; ++state) {
            for (uint8 request = 0; request < 8; ++request) {
                uint8 expectedH = (state & 1) | (request & 1);
                uint8 expectedD = ((state >> 1) & 1) | (((request >> 1) & 1) & (state & 1));
                uint8 expectedR = ((state >> 2) & 1) | (((request >> 2) & 1) & ((state >> 1) & 1) & (state & 1));
                uint8 expectedState = expectedH | (expectedD << 1) | (expectedR << 2);
                (bytes memory newState, bytes memory output) = processor.step(
                    circuitId,
                    abi.encodePacked(bytes1(state)),
                    abi.encodePacked(bytes1(request))
                );
                assertEq(uint8(newState[0]), expectedState, "state mismatch");
                assertEq(uint8(output[0]), expectedState == 7 ? 1 : 0, "output mismatch");
            }
        }
    }

    function testAcademicApprovalReachableTransitionsAndNoReset() public {
        uint256 circuitId = processor.registerCircuit(APPROVAL_NETLIST, 3, 1);
        uint8 state;
        uint8[4] memory requests = [uint8(1), uint8(2), uint8(4), uint8(7)];
        for (uint256 i; i < requests.length; ++i) {
            (bytes memory newState,) = processor.step(circuitId, abi.encodePacked(bytes1(state)), abi.encodePacked(bytes1(requests[i])));
            uint8 next = uint8(newState[0]);
            assertEq(next & state, state);
            state = next;
        }
        assertEq(state, 7);
        (bytes memory resetAttempt,) = processor.step(circuitId, hex"07", hex"00");
        assertEq(resetAttempt, hex"07");
    }

    function testMalformedNetlistsAreRejected() public {
        vm.expectRevert();
        processor.registerCircuit(hex"03", 0, 1);
        vm.expectRevert();
        processor.registerCircuit(hex"00", 2, 1);
        vm.expectRevert();
        processor.registerCircuit(hex"00000004000002", 2, 1);
        vm.expectRevert();
        processor.registerCircuit(hex"00000002000003", 2, 0);
        vm.expectRevert();
        processor.registerCircuit(hex"00000002000003", 3, 2);
    }

    function testPackingIsLenientForShortAndExtraVectors() public {
        uint256 nandId = processor.registerCircuit(NAND_NETLIST, 2, 1);
        assertEq(processor.eval(nandId, hex""), hex"01");
        assertEq(processor.eval(nandId, hex"ff00"), hex"00");

        uint256 toggleId = processor.registerCircuit(TOGGLE_NETLIST, 1, 1);
        (bytes memory nextState, bytes memory output) = processor.step(toggleId, hex"", hex"");
        assertEq(nextState, hex"00");
        assertEq(output, hex"00");
        (nextState, output) = processor.step(toggleId, hex"01ff", hex"01ff");
        assertEq(nextState, hex"00");
        assertEq(output, hex"00");
    }

    function testImplementationResourceLimitIsFailClosed() public {
        bytes memory oversized = new bytes(processor.MAX_NETLIST_BYTES() + 1);
        vm.expectRevert(TapeOutCompatibleProcessor.NetlistTooLarge.selector);
        processor.registerCircuit(oversized, 0, 1);
    }

    function testInvalidRefAndCyclicReferenceAreRejected() public {
        processor.registerCircuit(NAND_NETLIST, 2, 1);
        bytes memory mismatchedRef = abi.encodePacked(
            bytes1(0x02),
            address(processor),
            bytes8(uint64(1)),
            bytes1(uint8(1)),
            bytes1(uint8(1)),
            bytes3(uint24(2))
        );
        vm.expectRevert();
        processor.registerCircuit(mismatchedRef, 1, 1);

        bytes memory unknownProcessorRef = abi.encodePacked(
            bytes1(0x02),
            address(0xBEEF),
            bytes8(uint64(1)),
            bytes1(uint8(0)),
            bytes1(uint8(1))
        );
        vm.expectRevert();
        processor.registerCircuit(unknownProcessorRef, 0, 1);

        bytes memory selfRef = abi.encodePacked(
            bytes1(0x02),
            address(processor),
            bytes8(uint64(2)),
            bytes1(uint8(0)),
            bytes1(uint8(1))
        );
        vm.expectRevert();
        processor.registerCircuit(selfRef, 0, 1);
    }

    function testUnauthorizedModificationCannotChangePublishedNetlist() public {
        uint256 circuitId = processor.registerCircuit(NAND_NETLIST, 2, 1);
        address originalOwner = processor.ownerOf(circuitId);
        assertEq(originalOwner, address(this));
        vm.prank(address(0xCAFE));
        vm.expectRevert();
        processor.transferFrom(originalOwner, address(0xCAFE), circuitId);
        assertEq(processor.netlist(circuitId), NAND_NETLIST);
    }

    function testDifferentialNandAgainstPublishedPythonReference() public {
        uint256 circuitId = processor.registerCircuit(NAND_NETLIST, 2, 1);
        for (uint8 inputs = 0; inputs < 4; ++inputs) {
            string[] memory command = new string[](7);
            command[0] = "python3";
            command[1] = "test/reference/tap02_cli.py";
            command[2] = vm.toString(NAND_NETLIST);
            command[3] = "2";
            command[4] = "1";
            command[5] = "0x";
            command[6] = vm.toString(abi.encodePacked(bytes1(inputs)));
            bytes memory expected = vm.parseBytes(vm.ffiString(command));
            assertEq(processor.eval(circuitId, abi.encodePacked(bytes1(inputs))), expected);
        }
    }

    function testDifferentialToggleAgainstPublishedPythonReference() public {
        uint256 circuitId = processor.registerCircuit(TOGGLE_NETLIST, 1, 1);
        string[] memory command = new string[](7);
        command[0] = "python3";
        command[1] = "test/reference/tap02_cli.py";
        command[2] = vm.toString(TOGGLE_NETLIST);
        command[3] = "1";
        command[4] = "1";
        command[5] = "0x00";
        command[6] = "0x01";
        bytes memory expected = vm.parseBytes(vm.ffiString(command));
        (bytes memory state, bytes memory output) = processor.step(circuitId, hex"00", hex"01");
        assertEq(abi.encodePacked(state, output), expected);
    }
}
