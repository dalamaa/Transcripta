// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../contracts/CredentialVault.sol";

/// @notice Broadcast one recipient-paid, destination-bound delivery request.
/// The recipient key must be the recipient recorded in the credential.
contract RequestDelivery is Script {
    function run() external returns (bytes32 authorizationId) {
        if (!vm.envOr("DEPLOYMENT_APPROVED", false)) revert("set DEPLOYMENT_APPROVED=true after review");
        bool useCliSigner = vm.envOr("USE_CLI_SIGNER", false);
        uint256 recipientKey;
        CredentialVault vault = CredentialVault(payable(vm.envAddress("CREDENTIAL_VAULT")));
        bytes32 credentialId = vm.envBytes32("DEMO_CREDENTIAL_ID");
        bytes32 destination = vm.envBytes32("DEMO_DESTINATION");
        bytes32 recipientKeyId = vm.envBytes32("RECIPIENT_KEY_ID");
        uint256 fee = vm.envOr("DELIVERY_FEE_WEI", uint256(100_000_000_000_000));
        (, uint64 currentVersion,) = vault.credentialState(credentialId);

        if (useCliSigner) {
            vm.startBroadcast();
        } else {
            recipientKey = vm.envUint("RECIPIENT_PRIVATE_KEY");
            vm.startBroadcast(recipientKey);
        }
        if (vault.recipientKeyId(credentialId) == bytes32(0)) {
            vault.registerRecipientKey(credentialId, recipientKeyId);
        }
        authorizationId = vault.requestDelivery{value: fee}(credentialId, destination, currentVersion, recipientKeyId);
        vm.stopBroadcast();
        console2.log("authorization id");
        console2.logBytes32(authorizationId);
    }
}
