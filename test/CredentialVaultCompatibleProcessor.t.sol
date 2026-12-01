// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../contracts/CredentialVault.sol";
import "../contracts/TapeOutCompatibleProcessor.sol";
import "../contracts/VerifiGateTapeOutAdapter.sol";

/// @notice Full application proof using the independent processor for both
/// the stateful approval netlist and the composable delivery-policy netlist.
/// The separate official X Layer adapter path remains covered by the existing
/// fork test and is not replaced by this test.
contract CredentialVaultCompatibleProcessorTest is Test {
    bytes internal constant APPROVAL_NETLIST =
        hex"0100000a0100000d0100001200000005000005000000020000020000000800000900000006000006000000030000050000000b00000c000000040000060000000e00000e0000000f00000500000007000007000000110000100000000a00000d000000130000130000001400001200000015000015";
    // F(A,B,C,D) = (A AND B) OR (C AND D), expressed as seven NAND records.
    bytes internal constant PAIR_OR_NETLIST =
        hex"000000020000030000000600000600000004000005000000080000080000000900000900000007000007000000090000090000000a00000b";

    address internal constant HOD = address(0x1001);
    address internal constant DEAN = address(0x1002);
    address internal constant REGISTRAR = address(0x1003);
    address internal constant RECIPIENT = address(0x2001);
    uint256 internal constant FEE = 0.01 ether;
    bytes32 internal constant CREDENTIAL = keccak256("compatible-credential");
    bytes32 internal constant TRANSCRIPT = keccak256("compatible-transcript");
    bytes32 internal constant DESTINATION = keccak256("compatible-destination");
    bytes32 internal constant RECIPIENT_KEY = keccak256("compatible-recipient-key");

    function testVaultApprovalAndDeliveryUseRealCompatibleProcessor() public {
        TapeOutCompatibleFactory factory = new TapeOutCompatibleFactory();
        TapeOutCompatibleProcessor processor = TapeOutCompatibleProcessor(
            factory.createProcessor("VerifiGate compatible", "VGCPU", "TAP-02", 0)
        );
        uint256 baseApprovalId = processor.tapeout(APPROVAL_NETLIST, 3, 1);
        bytes memory reusableApprovalRef = abi.encodePacked(
            bytes1(uint8(0x02)),
            bytes20(address(processor)),
            bytes8(uint64(baseApprovalId)),
            bytes1(uint8(3)),
            bytes1(uint8(1)),
            bytes3(uint24(2)),
            bytes3(uint24(3)),
            bytes3(uint24(4))
        );
        uint256 approvalId = processor.tapeout(reusableApprovalRef, 3, 1);
        uint256 policyId = processor.tapeout(PAIR_OR_NETLIST, 4, 1);
        assertEq(baseApprovalId, 1);
        assertEq(approvalId, 2);
        assertEq(policyId, 3);

        CredentialVault vault = new CredentialVault(address(processor), approvalId, HOD, DEAN, REGISTRAR, FEE);
        VerifiGateTapeOutAdapter policy = new VerifiGateTapeOutAdapter(address(processor), policyId, address(vault));
        vault.setDeliveryPolicy(address(policy));
        vault.createCredential(CREDENTIAL, RECIPIENT, TRANSCRIPT);
        vm.prank(RECIPIENT);
        vault.registerRecipientKey(CREDENTIAL, RECIPIENT_KEY);
        vm.deal(RECIPIENT, FEE);

        vm.prank(HOD);
        vault.approve(CREDENTIAL);
        vm.prank(DEAN);
        vault.approve(CREDENTIAL);
        vm.prank(REGISTRAR);
        vault.approve(CREDENTIAL);
        assertTrue(vault.isApproved(CREDENTIAL));

        vm.prank(RECIPIENT);
        bytes32 authorizationId = vault.requestDelivery{value: FEE}(CREDENTIAL, DESTINATION, 4, RECIPIENT_KEY);
        assertEq(authorizationId, vault.computeAuthorizationId(CREDENTIAL, DESTINATION, 1));
        assertTrue(vault.deliveryWasIssued(CREDENTIAL, DESTINATION));

        bytes32 secondCredential = keccak256("compatible-credential-2");
        vault.createCredential(secondCredential, RECIPIENT, keccak256("compatible-transcript-2"));
        vm.prank(RECIPIENT);
        vault.registerRecipientKey(secondCredential, keccak256("compatible-recipient-key-2"));
        assertEq(vault.circuitId(), approvalId);
        vm.prank(HOD);
        vault.approve(secondCredential);
        vm.prank(DEAN);
        vault.approve(secondCredential);
        vm.prank(REGISTRAR);
        vault.approve(secondCredential);
        assertTrue(vault.isApproved(secondCredential));
    }
}
