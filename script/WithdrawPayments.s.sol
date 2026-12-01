// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../contracts/CredentialVault.sol";

/// @notice Pull accrued delivery revenue to a treasury address.
contract WithdrawPayments is Script {
    function run() external {
        if (!vm.envOr("DEPLOYMENT_APPROVED", false)) revert("set DEPLOYMENT_APPROVED=true after review");
        bool useCliSigner = vm.envOr("USE_CLI_SIGNER", false);
        uint256 ownerKey;
        CredentialVault vault = CredentialVault(payable(vm.envAddress("CREDENTIAL_VAULT")));
        address payable treasury = payable(vm.envAddress("TREASURY_RECIPIENT"));

        if (useCliSigner) {
            vm.startBroadcast();
        } else {
            ownerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
            vm.startBroadcast(ownerKey);
        }
        vault.withdrawPayments(treasury);
        vm.stopBroadcast();
    }
}
