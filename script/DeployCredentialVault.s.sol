// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../contracts/CredentialVault.sol";

/// @notice Deployment artifact only. It intentionally refuses to run unless
/// DEPLOYMENT_APPROVED=true is explicitly set by the operator.
contract DeployCredentialVault is Script {
    function run() external returns (CredentialVault vault) {
        if (!vm.envOr("DEPLOYMENT_APPROVED", false)) revert("set DEPLOYMENT_APPROVED=true after review");
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address processor = vm.envAddress("TAPEOUT_PROCESSOR");
        uint256 circuitId = vm.envUint("TAPEOUT_CIRCUIT_ID");
        address hod = vm.envAddress("HOD_WALLET");
        address dean = vm.envAddress("DEAN_WALLET");
        address registrar = vm.envAddress("REGISTRAR_WALLET");
        uint256 deliveryFee = vm.envUint("DELIVERY_FEE_WEI");

        vm.startBroadcast(deployerKey);
        vault = new CredentialVault(processor, circuitId, hod, dean, registrar, deliveryFee);
        vm.stopBroadcast();
    }
}
