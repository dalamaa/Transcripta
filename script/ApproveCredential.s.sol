// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../contracts/CredentialVault.sol";

/// @notice Broadcast one role-authenticated approval using ROLE_PRIVATE_KEY.
/// Run once with each of the HOD, Dean and Registrar wallet keys, in order.
contract ApproveCredential is Script {
    function run() external {
        if (!vm.envOr("DEPLOYMENT_APPROVED", false)) revert("set DEPLOYMENT_APPROVED=true after review");
        uint256 roleKey = vm.envUint("ROLE_PRIVATE_KEY");
        CredentialVault vault = CredentialVault(payable(vm.envAddress("CREDENTIAL_VAULT")));
        bytes32 credentialId = vm.envBytes32("DEMO_CREDENTIAL_ID");

        vm.startBroadcast(roleKey);
        vault.approve(credentialId);
        vm.stopBroadcast();
    }
}
