// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../contracts/TapeOutCompatibleProcessor.sol";

/// @notice Deploys the independent TAP-02-compatible processor and registers
/// the VerifiGate academic approval artifact. This script is intentionally
/// gated: a dry run is the default, and no transaction can be broadcast until
/// DEPLOYMENT_APPROVED=true is supplied explicitly.
contract DeployTapeOutCompatible is Script {
    bytes internal constant APPROVAL_NETLIST =
        hex"0100000a0100000d0100001200000005000005000000020000020000000800000900000006000006000000030000050000000b00000c000000040000060000000e00000e0000000f00000500000007000007000000110000100000000a00000d000000130000130000001400001200000015000015";

    function run()
        external
        returns (TapeOutCompatibleFactory factory, TapeOutCompatibleProcessor processor, uint256 circuitId)
    {
        if (!vm.envOr("DEPLOYMENT_APPROVED", false)) revert("set DEPLOYMENT_APPROVED=true after review");
        bool useCliSigner = vm.envOr("USE_CLI_SIGNER", false);
        uint256 deployerKey;
        uint256 tapeoutFee = vm.envOr("COMPATIBLE_TAPEOUT_FEE_WEI", uint256(0));

        if (useCliSigner) {
            vm.startBroadcast();
        } else {
            deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
            vm.startBroadcast(deployerKey);
        }
        factory = new TapeOutCompatibleFactory();
        address processorAddress = factory.createProcessor(
            vm.envOr("COMPATIBLE_PROCESSOR_NAME", string("VerifiGate compatible")),
            vm.envOr("COMPATIBLE_PROCESSOR_SYMBOL", string("VGCPU")),
            vm.envOr("COMPATIBLE_PROCESSOR_STORY", string("TAP-02 compatible development processor")),
            tapeoutFee
        );
        processor = TapeOutCompatibleProcessor(processorAddress);
        uint256 baseCircuitId = processor.tapeout{value: tapeoutFee}(APPROVAL_NETLIST, 3, 1);
        bytes memory reusableRef = abi.encodePacked(
            bytes1(uint8(0x02)),
            bytes20(address(processor)),
            bytes8(uint64(baseCircuitId)),
            bytes1(uint8(3)),
            bytes1(uint8(1)),
            bytes3(uint24(2)),
            bytes3(uint24(3)),
            bytes3(uint24(4))
        );
        circuitId = processor.tapeout{value: tapeoutFee}(reusableRef, 3, 1);
        vm.stopBroadcast();

        console2.log("compatible factory", address(factory));
        console2.log("compatible processor", address(processor));
        console2.log("base academic circuit id", baseCircuitId);
        console2.log("academic circuit id", circuitId);
        console2.log("academic netlist hash");
        console2.logBytes32(keccak256(APPROVAL_NETLIST));
    }
}
