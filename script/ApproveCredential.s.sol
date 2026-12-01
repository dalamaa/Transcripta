// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../contracts/CredentialVault.sol";

/// @notice Broadcast one role-authenticated approval using ROLE_PRIVATE_KEY.
/// Run once with each of the HOD, Dean and Registrar wallet keys, in order.
contract ApproveCredential is Script {
    function run() external {
        if (!vm.envOr("DEPLOYMENT_APPROVED", false)) revert("set DEPLOYMENT_APPROVED=true after review");
        bool useCliSigner = vm.envOr("USE_CLI_SIGNER", false);
        uint256 roleKey;
        CredentialVault vault = CredentialVault(payable(vm.envAddress("CREDENTIAL_VAULT")));
        bytes32 credentialId = vm.envBytes32("DEMO_CREDENTIAL_ID");

        if (useCliSigner) {
            vm.startBroadcast();
        } else {
            roleKey = vm.envUint("ROLE_PRIVATE_KEY");
            vm.startBroadcast(roleKey);
        }
        vault.approve(credentialId);
        vm.stopBroadcast();
    }
}
