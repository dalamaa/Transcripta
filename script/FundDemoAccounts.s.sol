// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";

/// @notice Funds the public demonstration actors from a separately controlled
/// sponsor account. This is deliberately gated separately from deployment.
/// The defaults are five times the current actor gas estimates plus the
/// 0.0001 OKB recipient payment. Recalculate before use if gas changes.
contract FundDemoAccounts is Script {
    uint256 internal constant HOD_DEFAULT = 18_611_300_930_565;
    uint256 internal constant DEAN_DEFAULT = 18_830_100_941_505;
    uint256 internal constant REGISTRAR_DEFAULT = 19_051_500_952_575;
    uint256 internal constant RECIPIENT_DEFAULT = 121_843_501_092_175;

    function run() external {
        if (!vm.envOr("FUNDING_APPROVED", false)) revert("set FUNDING_APPROVED=true after review");
        bool useCliSigner = vm.envOr("USE_CLI_SIGNER", false);
        uint256 funderKey;
        address payable hod = payable(vm.envAddress("HOD_WALLET"));
        address payable dean = payable(vm.envAddress("DEAN_WALLET"));
        address payable registrar = payable(vm.envAddress("REGISTRAR_WALLET"));
        address payable recipient = payable(vm.envAddress("DEMO_RECIPIENT"));
        uint256 hodAmount = vm.envOr("HOD_FUNDING_WEI", HOD_DEFAULT);
        uint256 deanAmount = vm.envOr("DEAN_FUNDING_WEI", DEAN_DEFAULT);
        uint256 registrarAmount = vm.envOr("REGISTRAR_FUNDING_WEI", REGISTRAR_DEFAULT);
        uint256 recipientAmount = vm.envOr("RECIPIENT_FUNDING_WEI", RECIPIENT_DEFAULT);

        if (useCliSigner) {
            vm.startBroadcast();
        } else {
            funderKey = vm.envUint("FUNDER_PRIVATE_KEY");
            vm.startBroadcast(funderKey);
        }
        _send(hod, hodAmount);
        _send(dean, deanAmount);
        _send(registrar, registrarAmount);
        _send(recipient, recipientAmount);
        vm.stopBroadcast();
    }

    function _send(address payable recipient, uint256 amount) internal {
        (bool success,) = recipient.call{value: amount}("");
        if (!success) revert("account funding transfer failed");
    }
}
