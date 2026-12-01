// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../contracts/TapeOutCompatibleProcessor.sol";
import "../contracts/CredentialVault.sol";
import "../contracts/VerifiGateTapeOutAdapter.sol";

/// @notice One reviewed, gated deployment path for the public X Layer MVP.
///
/// This script deploys the independently implemented TAP-02-compatible
/// processor and its academic circuit, then deploys the application vault and
/// the adapter for the already deployed official X Layer processor/circuit 47.
/// It also configures the adapter and creates one fictional credential.
///
/// The three approval transactions and delivery request intentionally remain
/// separate: they must be signed by the configured institutional wallets and
/// the recipient, respectively. See ApproveCredential and RequestDelivery.
/// No transaction can be broadcast unless DEPLOYMENT_APPROVED=true is set.
contract DeployVerifiGateMainnet is Script {
    address internal constant OFFICIAL_PROCESSOR = 0x69F663931209096037474d7C20402232E5C762cA;
    uint256 internal constant OFFICIAL_CIRCUIT_ID = 47;

    bytes internal constant APPROVAL_NETLIST =
        hex"0100000a0100000d0100001200000005000005000000020000020000000800000900000006000006000000030000050000000b00000c000000040000060000000e00000e0000000f00000500000007000007000000110000100000000a00000d000000130000130000001400001200000015000015";

    function run()
        external
        returns (
            TapeOutCompatibleFactory factory,
            TapeOutCompatibleProcessor processor,
            uint256 academicCircuitId,
            CredentialVault vault,
            VerifiGateTapeOutAdapter adapter
        )
    {
        if (!vm.envOr("DEPLOYMENT_APPROVED", false)) {
            revert("set DEPLOYMENT_APPROVED=true after review");
        }

        bool useCliSigner = vm.envOr("USE_CLI_SIGNER", false);
        uint256 deployerKey;
        uint256 tapeoutFee = vm.envOr("COMPATIBLE_TAPEOUT_FEE_WEI", uint256(0));
        uint256 deliveryFee = vm.envOr("DELIVERY_FEE_WEI", uint256(100_000_000_000_000));
        address deployer;
        if (useCliSigner) {
            deployer = vm.envAddress("DEPLOYER_WALLET");
        } else {
            deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
            deployer = vm.addr(deployerKey);
        }
        address issuer = vm.envOr("ISSUER_WALLET", deployer);
        address hod = vm.envAddress("HOD_WALLET");
        address dean = vm.envAddress("DEAN_WALLET");
        address registrar = vm.envAddress("REGISTRAR_WALLET");
        bytes32 credentialId = vm.envBytes32("DEMO_CREDENTIAL_ID");
        address recipient = vm.envAddress("DEMO_RECIPIENT");
        bytes32 transcriptHash = vm.envBytes32("DEMO_TRANSCRIPT_HASH");

        if (useCliSigner) vm.startBroadcast();
        else vm.startBroadcast(deployerKey);

        factory = new TapeOutCompatibleFactory();
        address processorAddress = factory.createProcessor(
            vm.envOr("COMPATIBLE_PROCESSOR_NAME", string("VerifiGate compatible")),
            vm.envOr("COMPATIBLE_PROCESSOR_SYMBOL", string("VGCPU")),
            vm.envOr("COMPATIBLE_PROCESSOR_STORY", string("TAP-02 compatible development processor")),
            tapeoutFee
        );
        processor = TapeOutCompatibleProcessor(processorAddress);
        uint256 baseAcademicCircuitId = processor.tapeout{value: tapeoutFee}(APPROVAL_NETLIST, 3, 1);
        bytes memory reusableAcademicRef = abi.encodePacked(
            bytes1(uint8(0x02)),
            bytes20(address(processor)),
            bytes8(uint64(baseAcademicCircuitId)),
            bytes1(uint8(3)),
            bytes1(uint8(1)),
            bytes3(uint24(2)),
            bytes3(uint24(3)),
            bytes3(uint24(4))
        );
        academicCircuitId = processor.tapeout{value: tapeoutFee}(reusableAcademicRef, 3, 1);

        vault = new CredentialVault(address(processor), academicCircuitId, hod, dean, registrar, deliveryFee);
        adapter = new VerifiGateTapeOutAdapter(OFFICIAL_PROCESSOR, OFFICIAL_CIRCUIT_ID, address(vault));
        vault.setDeliveryPolicy(address(adapter));
        vault.createCredential(credentialId, recipient, transcriptHash);
        // The initial credential is created by the deploying issuer. An
        // optional separate university issuer can take over after that demo
        // record is created, avoiding an impossible same-key transition.
        if (issuer != deployer) vault.setIssuer(issuer);

        vm.stopBroadcast();

        console2.log("compatible factory", address(factory));
        console2.log("compatible processor", address(processor));
        console2.log("academic circuit id", academicCircuitId);
        console2.log("base academic circuit id", baseAcademicCircuitId);
        console2.log("credential vault", address(vault));
        console2.log("official TapeOut adapter", address(adapter));
        console2.log("delivery fee wei", deliveryFee);
        console2.log("academic netlist hash");
        console2.logBytes32(keccak256(APPROVAL_NETLIST));
    }
}
