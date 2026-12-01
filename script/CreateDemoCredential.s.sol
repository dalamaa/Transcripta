// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../contracts/CredentialVault.sol";

/// @notice Fictional demo record creation artifact. It never invents a live
/// transcript hash: the operator supplies the hash through the environment.
contract CreateDemoCredential is Script {
    function run() external {
        if (!vm.envOr("DEPLOYMENT_APPROVED", false)) revert("set DEPLOYMENT_APPROVED=true after review");
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        CredentialVault vault = CredentialVault(payable(vm.envAddress("CREDENTIAL_VAULT")));
        bytes32 credentialId = vm.envBytes32("DEMO_CREDENTIAL_ID");
        address recipient = vm.envAddress("DEMO_RECIPIENT");
        bytes32 transcriptHash = vm.envBytes32("DEMO_TRANSCRIPT_HASH");

        vm.startBroadcast(deployerKey);
        vault.createCredential(credentialId, recipient, transcriptHash);
        vm.stopBroadcast();
    }
}
