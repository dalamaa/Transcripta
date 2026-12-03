// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../contracts/CredentialVault.sol";

/// @dev Local-only TapeOut step double. It models the corrected previous-state
/// circuit; it is not evidence of a deployed custom circuit on X Layer.
contract MockSequentialTapeOut is ITapeOutSequential {
    bool public shouldRevert;
    bool public forceFalseOutput;
    bool public forceReset;

    function setRevert(bool value) external {
        shouldRevert = value;
    }

    function setFalseOutput(bool value) external {
        forceFalseOutput = value;
    }

    function setReset(bool value) external {
        forceReset = value;
    }

    function step(uint256, bytes calldata state, bytes calldata inputs)
        external
        view
        returns (bytes memory newState, bytes memory outputs)
    {
        if (shouldRevert) revert("mock processor failure");
        uint8 current = uint8(state[0]);
        uint8 request = uint8(inputs[0]);
        uint8 next;
        if (forceReset) {
            next = 0;
        } else {
            next = current;
            if ((request & 0x01) != 0) next |= 0x01;
            if ((request & 0x02) != 0 && (current & 0x01) != 0) next |= 0x02;
            if ((request & 0x04) != 0 && (current & 0x03) == 0x03) next |= 0x04;
        }
        uint8 output = next == 0x07 ? 1 : 0;
        if (forceFalseOutput) output = 1 - output;
        return (abi.encodePacked(bytes1(next)), abi.encodePacked(bytes1(output)));
    }
}

contract MockDeliveryPolicy is ITapeOutDeliveryPolicy {
    bool public shouldRevert;
    bool public allowed = true;

    function setRevert(bool value) external {
        shouldRevert = value;
    }

    function setAllowed(bool value) external {
        allowed = value;
    }

    function evaluateComposedAnd(bytes calldata inputs) external view returns (bool) {
        if (shouldRevert) revert("delivery policy failure");
        return allowed && uint8(inputs[0]) == 0x0f;
    }

    function enforceComposedAnd(bytes calldata inputs) external view returns (bool) {
        if (shouldRevert) revert("delivery policy failure");
        return allowed && uint8(inputs[0]) == 0x0f;
    }
}

contract CredentialVaultTest is Test {
    bytes32 internal constant CREDENTIAL = keccak256("credential-1");
    bytes32 internal constant APPROVED_CREDENTIAL = keccak256("credential-approved");
    bytes32 internal constant TRANSCRIPT_V1 = keccak256("transcript-v1");
    bytes32 internal constant TRANSCRIPT_V2 = keccak256("transcript-v2");
    bytes32 internal constant DESTINATION = keccak256("destination-1");
    bytes32 internal constant RECIPIENT_KEY = keccak256("recipient-key-1");
    bytes32 internal constant PAID_REQUEST = keccak256("paid-request-1");

    address internal constant HOD = address(0x1001);
    address internal constant DEAN = address(0x1002);
    address internal constant REGISTRAR = address(0x1003);
    address internal constant RECIPIENT = address(0x2001);
    address internal constant OUTSIDER = address(0x3001);
    uint256 internal constant FEE = 0.01 ether;

    MockSequentialTapeOut internal processor;
    MockDeliveryPolicy internal deliveryPolicy;
    CredentialVault internal vault;

    function setUp() public {
        processor = new MockSequentialTapeOut();
        deliveryPolicy = new MockDeliveryPolicy();
        vault = new CredentialVault(address(processor), 99, HOD, DEAN, REGISTRAR, FEE);
        vault.setDeliveryPolicy(address(deliveryPolicy));
        vault.createCredential(CREDENTIAL, RECIPIENT, TRANSCRIPT_V1);
        vm.prank(RECIPIENT);
        vault.registerRecipientKey(CREDENTIAL, RECIPIENT_KEY);
        vm.deal(RECIPIENT, 10 ether);
    }

    function _approveAll() internal {
        _approveCredential(CREDENTIAL);
    }

    function _approveCredential(bytes32 credentialId) internal {
        vm.prank(HOD);
        vault.approve(credentialId);
        vm.prank(DEAN);
        vault.approve(credentialId);
        vm.prank(REGISTRAR);
        vault.approve(credentialId);
    }

    function testUnauthorizedApproval() public {
        vm.prank(OUTSIDER);
        vm.expectPartialRevert(CredentialVault.Unauthorized.selector);
        vault.approve(CREDENTIAL);
    }

    function testOutOfOrderApproval() public {
        vm.prank(DEAN);
        vm.expectPartialRevert(CredentialVault.OutOfOrder.selector);
        vault.approve(CREDENTIAL);

        vm.prank(REGISTRAR);
        vm.expectPartialRevert(CredentialVault.OutOfOrder.selector);
        vault.approve(CREDENTIAL);
    }

    function testPersistentMonotonicStateTransitions() public {
        vm.prank(HOD);
        vault.approve(CREDENTIAL);
        (bytes memory state, uint64 version,) = vault.credentialState(CREDENTIAL);
        assertEq(uint8(state[0]), 0x01);
        assertEq(version, 2);

        vm.prank(DEAN);
        vault.approve(CREDENTIAL);
        (state, version,) = vault.credentialState(CREDENTIAL);
        assertEq(uint8(state[0]), 0x03);
        assertEq(version, 3);

        vm.prank(REGISTRAR);
        vault.approve(CREDENTIAL);
        (state, version,) = vault.credentialState(CREDENTIAL);
        assertEq(uint8(state[0]), 0x07);
        assertEq(version, 4);
        assertTrue(vault.isApproved(CREDENTIAL));
    }

    function testAuthorizedCertifierCanCertifyImportedRecordWithoutReplay() public {
        bytes32 evidenceHash = keccak256("historical-evidence-package");
        vault.certifyImportedCredential(CREDENTIAL, evidenceHash);

        assertTrue(vault.certified(CREDENTIAL));
        assertEq(vault.certificationEvidenceHash(CREDENTIAL), evidenceHash);
        assertTrue(vault.isApproved(CREDENTIAL));

        vm.prank(HOD);
        vm.expectPartialRevert(CredentialVault.CertifiedCredentialCannotUseLegacyApproval.selector);
        vault.approve(CREDENTIAL);
    }

    function testUnauthorizedCertifierAndMissingEvidenceAreRejected() public {
        vm.prank(OUTSIDER);
        vm.expectPartialRevert(CredentialVault.UnauthorizedCertifier.selector);
        vault.certifyImportedCredential(CREDENTIAL, keccak256("evidence"));

        vm.expectRevert(CredentialVault.CertificationEvidenceMissing.selector);
        vault.certifyImportedCredential(CREDENTIAL, bytes32(0));
    }

    function testDeliveryPolicyInputsAreFactDerived() public {
        assertEq(vault.previewDeliveryPolicyInputs(CREDENTIAL, RECIPIENT, DESTINATION, FEE, 1, RECIPIENT_KEY), hex"0e");
        _approveAll();
        assertEq(vault.previewDeliveryPolicyInputs(CREDENTIAL, RECIPIENT, DESTINATION, FEE, 4, RECIPIENT_KEY), hex"0f");
        assertEq(vault.previewDeliveryPolicyInputs(CREDENTIAL, RECIPIENT, DESTINATION, FEE - 1, 4, RECIPIENT_KEY), hex"0d");
        assertEq(vault.previewDeliveryPolicyInputs(CREDENTIAL, OUTSIDER, DESTINATION, FEE, 4, RECIPIENT_KEY), hex"0b");
        assertEq(vault.previewDeliveryPolicyInputs(CREDENTIAL, RECIPIENT, bytes32(0), FEE, 4, RECIPIENT_KEY), hex"0b");
        assertEq(vault.previewDeliveryPolicyInputs(CREDENTIAL, RECIPIENT, DESTINATION, FEE, 3, RECIPIENT_KEY), hex"07");
        assertEq(vault.previewDeliveryPolicyInputs(CREDENTIAL, RECIPIENT, DESTINATION, FEE, 4, keccak256("wrong-key")), hex"0b");
    }

    function testAllSixteenFactDerivedPolicyInputs() public {
        vault.createCredential(APPROVED_CREDENTIAL, RECIPIENT, TRANSCRIPT_V1);
        vm.prank(RECIPIENT);
        vault.registerRecipientKey(APPROVED_CREDENTIAL, keccak256("approved-recipient-key"));
        _approveCredential(APPROVED_CREDENTIAL);

        for (uint8 mask = 0; mask < 16; mask++) {
            bool approved = (mask & 0x01) != 0;
            bool paid = (mask & 0x02) != 0;
            bool recipientBound = (mask & 0x04) != 0;
            bool currentVersion = (mask & 0x08) != 0;
            bytes32 credentialId = approved ? APPROVED_CREDENTIAL : CREDENTIAL;
            bytes32 keyId = recipientBound
                ? (approved ? keccak256("approved-recipient-key") : RECIPIENT_KEY)
                : keccak256("wrong-key");
            uint64 version = approved
                ? (currentVersion ? 4 : 3)
                : (currentVersion ? 1 : 0);
            bytes1 inputs = vault.previewDeliveryPolicyInputs(
                credentialId,
                recipientBound ? RECIPIENT : OUTSIDER,
                recipientBound ? DESTINATION : bytes32(0),
                paid ? FEE : FEE - 1,
                version,
                keyId
            );
            assertEq(uint8(inputs[0]), mask);
        }
    }

    function testCircuitUsesPreviousStateForSimultaneousRequests() public {
        (bytes memory next, bytes memory output) = processor.step(99, hex"00", hex"07");
        assertEq(next, hex"01");
        assertEq(output, hex"00");

        (next, output) = processor.step(99, hex"01", hex"06");
        assertEq(next, hex"03");
        assertEq(output, hex"00");

        (next, output) = processor.step(99, hex"03", hex"04");
        assertEq(next, hex"07");
        assertEq(output, hex"01");

        (next, output) = processor.step(99, hex"07", hex"07");
        assertEq(next, hex"07");
        assertEq(output, hex"01");
    }

    function testFuzz_CorrectedCircuitIsMonotonic(uint8 state, uint8 request) public view {
        state &= 0x07;
        request &= 0x07;
        (bytes memory nextState, bytes memory output) = processor.step(
            99,
            abi.encodePacked(bytes1(state)),
            abi.encodePacked(bytes1(request))
        );
        uint8 next = uint8(nextState[0]);
        assertEq(next & state, state);
        assertEq(uint8(output[0]), next == 0x07 ? 1 : 0);
    }

    function invariant_StoredStateUsesOnlyApprovalBits() public view {
        (bytes memory state,,) = vault.credentialState(CREDENTIAL);
        assertEq(uint8(state[0]) & 0xf8, 0);
    }

    function testDuplicateApprovalCannotReplayOrReset() public {
        vm.prank(HOD);
        vault.approve(CREDENTIAL);
        vm.prank(HOD);
        vm.expectPartialRevert(CredentialVault.DuplicateApproval.selector);
        vault.approve(CREDENTIAL);

        vm.prank(OUTSIDER);
        vm.expectPartialRevert(CredentialVault.UnauthorizedIssuer.selector);
        vault.correctCredential(CREDENTIAL, TRANSCRIPT_V2);
    }

    function testFalseCircuitOutputIsRejected() public {
        processor.setFalseOutput(true);
        vm.prank(HOD);
        vm.expectPartialRevert(CredentialVault.InvalidCircuitOutput.selector);
        vault.approve(CREDENTIAL);
    }

    function testProcessorFailureIsRejected() public {
        processor.setRevert(true);
        vm.prank(HOD);
        vm.expectPartialRevert(CredentialVault.ProcessorFailure.selector);
        vault.approve(CREDENTIAL);
    }

    function testNonMonotonicProcessorStateIsRejected() public {
        processor.setReset(true);
        vm.prank(HOD);
        vm.expectPartialRevert(CredentialVault.UnexpectedState.selector);
        vault.approve(CREDENTIAL);
    }

    function testRecipientSubstitutionIsRejected() public {
        _approveAll();
        vm.deal(OUTSIDER, 1 ether);
        vm.prank(OUTSIDER);
        vm.expectPartialRevert(CredentialVault.UnauthorizedRecipient.selector);
        vault.requestDelivery{value: FEE}(CREDENTIAL, DESTINATION, 4, RECIPIENT_KEY);
    }

    function testDeliveryRequiresPolicyApproval() public {
        _approveAll();
        deliveryPolicy.setAllowed(false);
        vm.prank(RECIPIENT);
        vm.expectPartialRevert(CredentialVault.DeliveryPolicyDenied.selector);
        vault.requestDelivery{value: FEE}(CREDENTIAL, DESTINATION, 4, RECIPIENT_KEY);
    }

    function testDeliveryPolicyFailureIsFailClosed() public {
        _approveAll();
        deliveryPolicy.setRevert(true);
        vm.prank(RECIPIENT);
        vm.expectPartialRevert(CredentialVault.DeliveryPolicyFailure.selector);
        vault.requestDelivery{value: FEE}(CREDENTIAL, DESTINATION, 4, RECIPIENT_KEY);
    }

    function testDeliveryPolicyCannotBeReplaced() public {
        address replacement = address(new MockDeliveryPolicy());
        vm.expectPartialRevert(CredentialVault.DeliveryPolicyAlreadyConfigured.selector);
        vault.setDeliveryPolicy(replacement);
    }

    function testIncorrectPaymentIsRejected() public {
        _approveAll();
        vm.prank(RECIPIENT);
        vm.expectPartialRevert(CredentialVault.IncorrectPayment.selector);
        vault.requestDelivery{value: FEE - 1}(CREDENTIAL, DESTINATION, 4, RECIPIENT_KEY);
    }

    function testDuplicateRequestsAreRejectedPerCredentialVersion() public {
        _approveAll();
        vm.prank(RECIPIENT);
        vault.requestDelivery{value: FEE}(CREDENTIAL, DESTINATION, 4, RECIPIENT_KEY);

        vm.prank(RECIPIENT);
        vm.expectPartialRevert(CredentialVault.DuplicateDelivery.selector);
        vault.requestDelivery{value: FEE}(CREDENTIAL, DESTINATION, 4, RECIPIENT_KEY);
    }

    function testPaidRequestCanBeRegisteredBeforeCredentialIsAvailableAndConsumedOnce() public {
        bytes32 destination = keccak256("paid-request-destination");
        vm.prank(RECIPIENT);
        vault.registerPaidRequest{value: FEE}(PAID_REQUEST, destination);
        assertEq(vault.accruedPayments(), FEE);

        _approveAll();
        vm.prank(RECIPIENT);
        bytes32 authorizationId = vault.requestDeliveryForPaidRequest(
            PAID_REQUEST,
            CREDENTIAL,
            destination,
            4,
            RECIPIENT_KEY
        );
        assertTrue(authorizationId != bytes32(0));
        assertEq(vault.accruedPayments(), FEE);

        vm.prank(RECIPIENT);
        vm.expectPartialRevert(CredentialVault.PaidRequestAlreadyConsumed.selector);
        vault.requestDeliveryForPaidRequest(PAID_REQUEST, CREDENTIAL, destination, 4, RECIPIENT_KEY);
    }

    function testPaidRequestCannotBeReplacedOrConsumedByAnotherWallet() public {
        bytes32 destination = keccak256("paid-request-destination-2");
        vm.prank(RECIPIENT);
        vault.registerPaidRequest{value: FEE}(PAID_REQUEST, destination);

        _approveAll();
        vm.deal(OUTSIDER, 1 ether);
        vm.prank(OUTSIDER);
        vm.expectPartialRevert(CredentialVault.PaidRequestCallerMismatch.selector);
        vault.requestDeliveryForPaidRequest(PAID_REQUEST, CREDENTIAL, destination, 4, RECIPIENT_KEY);

        vm.prank(RECIPIENT);
        vm.expectPartialRevert(CredentialVault.PaidRequestAlreadyExists.selector);
        vault.registerPaidRequest{value: FEE}(PAID_REQUEST, destination);
    }

    function testPaidRequestDestinationCanBeCorrectedBeforeConsumption() public {
        bytes32 original = keccak256("paid-request-destination-original");
        bytes32 replacement = keccak256("paid-request-destination-corrected");
        vm.prank(RECIPIENT);
        vault.registerPaidRequest{value: FEE}(PAID_REQUEST, original);

        vm.prank(OUTSIDER);
        vm.expectPartialRevert(CredentialVault.PaidRequestCallerMismatch.selector);
        vault.updatePaidRequestDestination(PAID_REQUEST, replacement);

        vm.prank(RECIPIENT);
        vault.updatePaidRequestDestination(PAID_REQUEST, replacement);
        (, bytes32 storedDestination,,,) = vault.paidRequests(PAID_REQUEST);
        assertEq(storedDestination, replacement);

        _approveAll();
        vm.prank(RECIPIENT);
        vault.requestDeliveryForPaidRequest(PAID_REQUEST, CREDENTIAL, replacement, 4, RECIPIENT_KEY);

        vm.prank(RECIPIENT);
        vm.expectPartialRevert(CredentialVault.PaidRequestAlreadyConsumed.selector);
        vault.updatePaidRequestDestination(PAID_REQUEST, original);
    }

    function testSupersededCredentialRequiresFreshApprovals() public {
        _approveAll();
        uint64 approvedVersion = _version();

        vault.correctCredential(CREDENTIAL, TRANSCRIPT_V2);
        (bytes memory state, uint64 correctedVersion,) = vault.credentialState(CREDENTIAL);
        assertEq(uint8(state[0]), 0);
        assertGt(correctedVersion, approvedVersion);

        vm.prank(RECIPIENT);
        vm.expectPartialRevert(CredentialVault.NotApproved.selector);
        vault.requestDelivery{value: FEE}(CREDENTIAL, DESTINATION, 7, RECIPIENT_KEY);

        _approveAll();
        vm.prank(RECIPIENT);
        vault.requestDelivery{value: FEE}(CREDENTIAL, DESTINATION, 8, RECIPIENT_KEY);
    }

    function testRevocationBlocksFutureDelivery() public {
        _approveAll();
        vault.revokeCredential(CREDENTIAL);
        assertFalse(vault.isApproved(CREDENTIAL));

        vm.prank(RECIPIENT);
        vm.expectPartialRevert(CredentialVault.CredentialRevoked.selector);
        vault.requestDelivery{value: FEE}(CREDENTIAL, DESTINATION, 8, RECIPIENT_KEY);

        vm.expectPartialRevert(CredentialVault.AlreadyRevoked.selector);
        vault.revokeCredential(CREDENTIAL);
    }

    function testOnlyOwnerCanWithdrawAndPaymentIsPullBased() public {
        _approveAll();
        vm.prank(RECIPIENT);
        vault.requestDelivery{value: FEE}(CREDENTIAL, DESTINATION, 4, RECIPIENT_KEY);
        assertEq(vault.accruedPayments(), FEE);

        vm.prank(OUTSIDER);
        vm.expectPartialRevert(CredentialVault.Unauthorized.selector);
        vault.withdrawPayments(payable(OUTSIDER));

        uint256 beforeBalance = HOD.balance;
        vault.withdrawPayments(payable(HOD));
        assertEq(vault.accruedPayments(), 0);
        assertEq(HOD.balance, beforeBalance + FEE);
    }

    function testIssuerAuthenticationSurvivesOwnerTransferUntilChanged() public {
        address newOwner = address(0x4001);
        vault.transferOwnership(newOwner);

        vm.prank(newOwner);
        vault.acceptOwnership();
        vm.prank(newOwner);
        vm.expectPartialRevert(CredentialVault.UnauthorizedIssuer.selector);
        vault.createCredential(keccak256("credential-2"), RECIPIENT, TRANSCRIPT_V1);

        vm.prank(newOwner);
        vault.setIssuer(newOwner);
        vm.prank(newOwner);
        vault.createCredential(keccak256("credential-2"), RECIPIENT, TRANSCRIPT_V1);
    }

    function _version() internal view returns (uint64 version) {
        (, version,) = vault.credentialState(CREDENTIAL);
    }
}

/// @dev Read-only fork test hook. This intentionally targets the already live
/// LATCH sample only; the custom approval netlist is not deployed here.
contract CredentialVaultXLayerForkTest is Test {
    address internal constant LIVE_LATCH_PROCESSOR = 0x839bdD6fa7A66416A609A735e11DE5411B98574e;

    function testLiveTapeOutStepCanBeCalledReadOnly() public {
        vm.createSelectFork(vm.envString("XLAYER_RPC_URL"));
        (bytes memory newState, bytes memory output) = ITapeOutSequential(LIVE_LATCH_PROCESSOR).step(4, hex"00", hex"");
        assertEq(newState, hex"01");
        assertEq(output, hex"01");
    }
}
