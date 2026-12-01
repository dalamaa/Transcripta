// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../contracts/CredentialVault.sol";

/// @notice Fictional demo record creation artifact. It never invents a live
/// transcript hash: the operator supplies the hash through the environment.
contract CreateDemoCredential is Script {
    function run() external {
        if (!vm.envOr("DEPLOYMENT_APPROVED", false)) revert("set DEPLOYMENT_APPROVED=true after review");
        bool useCliSigner = vm.envOr("USE_CLI_SIGNER", false);
        uint256 deployerKey;
        CredentialVault vault = CredentialVault(payable(vm.envAddress("CREDENTIAL_VAULT")));
        bytes32 credentialId = vm.envBytes32("DEMO_CREDENTIAL_ID");
        address recipient = vm.envAddress("DEMO_RECIPIENT");
        bytes32 transcriptHash = vm.envBytes32("DEMO_TRANSCRIPT_HASH");

        if (useCliSigner) {
            vm.startBroadcast();
        } else {
            deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
            vm.startBroadcast(deployerKey);
        }
        vault.createCredential(credentialId, recipient, transcriptHash);
        vm.stopBroadcast();
    }
}
