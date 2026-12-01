// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../contracts/CredentialVault.sol";

/// @notice Role/issuer configuration artifact. No call is permitted without
/// the explicit deployment approval flag.
contract ConfigureCredentialVault is Script {
    function run() external {
        if (!vm.envOr("DEPLOYMENT_APPROVED", false)) revert("set DEPLOYMENT_APPROVED=true after review");
        bool useCliSigner = vm.envOr("USE_CLI_SIGNER", false);
        uint256 deployerKey;
        CredentialVault vault = CredentialVault(payable(vm.envAddress("CREDENTIAL_VAULT")));
        address issuer = vm.envAddress("ISSUER_WALLET");
        address hod = vm.envAddress("HOD_WALLET");
        address dean = vm.envAddress("DEAN_WALLET");
        address registrar = vm.envAddress("REGISTRAR_WALLET");

        if (useCliSigner) {
            vm.startBroadcast();
        } else {
            deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
            vm.startBroadcast(deployerKey);
        }
        vault.setIssuer(issuer);
        vault.setInstitutionalWallets(hod, dean, registrar);
        vm.stopBroadcast();
    }
}
