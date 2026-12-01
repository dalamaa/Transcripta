// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../contracts/CredentialVault.sol";

/// @notice Pull accrued delivery revenue to a treasury address.
contract WithdrawPayments is Script {
    function run() external {
        if (!vm.envOr("DEPLOYMENT_APPROVED", false)) revert("set DEPLOYMENT_APPROVED=true after review");
        uint256 ownerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        CredentialVault vault = CredentialVault(payable(vm.envAddress("CREDENTIAL_VAULT")));
        address payable treasury = payable(vm.envAddress("TREASURY_RECIPIENT"));

        vm.startBroadcast(ownerKey);
        vault.withdrawPayments(treasury);
        vm.stopBroadcast();
    }
}
