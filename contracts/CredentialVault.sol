// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ITapeOutSequential {
    function step(uint256 circuitId, bytes calldata state, bytes calldata inputs)
        external
        view
        returns (bytes memory newState, bytes memory outputs);
}

interface ITapeOutDeliveryPolicy {
    function evaluateComposedAnd(bytes calldata inputs) external view returns (bool allowed);
    function enforceComposedAnd(bytes calldata inputs) external view returns (bool allowed);
}

/// @notice Application-owned persistence wrapper around a stateful TapeOut
/// processor. TapeOut computes a transition; this contract owns the canonical
/// credential state and decides whether that transition may be committed.
///
/// The configured circuit is expected to implement the following 3-bit,
/// previous-state state machine:
///   state bits:  HOD=bit0, Dean=bit1, Registrar=bit2
///   input bits:  HOD request=bit0, Dean request=bit1, Registrar request=bit2
///   H' = H OR H_req
///   D' = D OR (D_req AND H)
///   R' = R OR (R_req AND D AND H)
///   output:      1 iff H' AND D' AND R'
///
/// The application additionally authenticates each request by the caller's
/// institutional wallet and requires the exact expected one-role transition.
/// Explicit issuer-authorized correction is the only operation that may create
/// a new credential version and reset approval state.
contract CredentialVault {
    uint8 public constant HOD_ROLE = 1;
    uint8 public constant DEAN_ROLE = 2;
    uint8 public constant REGISTRAR_ROLE = 3;

    error Unauthorized(address caller);
    error UnauthorizedIssuer(address caller);
    error UnknownCredential(bytes32 credentialId);
    error CredentialAlreadyExists(bytes32 credentialId);
    error CredentialRevoked(bytes32 credentialId);
    error AlreadyRevoked(bytes32 credentialId);
    error InvalidAddress();
    error InvalidHash();
    error InvalidRole();
    error OutOfOrder(uint8 role, uint8 state);
    error DuplicateApproval(uint8 role);
    error InvalidState(bytes state);
    error NonMonotonicState(bytes oldState, bytes newState);
    error UnexpectedState(bytes expected, bytes actual);
    error InvalidCircuitOutput(bytes output);
    error ProcessorFailure();
    error NotApproved(bytes32 credentialId);
    error UnauthorizedRecipient(address caller);
    error IncorrectPayment(uint256 expected, uint256 actual);
    error InvalidDestination();
    error DuplicateDelivery(bytes32 credentialId, bytes32 destination);
    error DuplicateWallet();
    error NothingToWithdraw();
    error WithdrawalFailed();
    error DeliveryPolicyAlreadyConfigured();
    error DeliveryPolicyFailure();
    error DeliveryPolicyDenied();
    error CertificationAlreadyRecorded(bytes32 credentialId);
    error CertificationEvidenceMissing();
    error UnauthorizedCertifier(address caller);
    error CertifiedCredentialCannotUseLegacyApproval(bytes32 credentialId);
    error RecipientKeyAlreadyRegistered(bytes32 credentialId);
    error RecipientKeyMissing(bytes32 credentialId);
    error RecipientKeyMismatch(bytes32 expected, bytes32 actual);
    error StaleCredentialVersion(uint64 expected, uint64 actual);
    error PaidRequestAlreadyExists(bytes32 requestId);
    error UnknownPaidRequest(bytes32 requestId);
    error PaidRequestAlreadyConsumed(bytes32 requestId);
    error PaidRequestCallerMismatch(address expected, address actual);
    error PaidRequestDestinationMismatch(bytes32 expected, bytes32 actual);
    error PaidRequestDestinationUnchanged(bytes32 destination);

    struct Credential {
        bytes32 transcriptHash;
        address recipient;
        bytes state;
        uint64 version;
        uint64 deliveryNonce;
        bool exists;
        bool revoked;
    }

    struct PaidRequest {
        address requester;
        bytes32 destination;
        uint256 amount;
        bool exists;
        bool consumed;
    }

    address public owner;
    address public pendingOwner;
    address public issuer;
    address public hodWallet;
    address public deanWallet;
    address public registrarWallet;
    address public certifier;
    address public immutable processor;
    uint256 public immutable circuitId;
    uint256 public immutable deliveryFee;
    address public deliveryPolicy;
    uint256 public accruedPayments;
    bool private withdrawalLock;

    mapping(bytes32 => Credential) private credentials;
    mapping(bytes32 => mapping(bytes32 => uint64)) private deliveryIssuedAtVersion;
    mapping(bytes32 => bytes32) public recipientKeyId;
    mapping(bytes32 => bool) public certified;
    mapping(bytes32 => bytes32) public certificationEvidenceHash;
    mapping(bytes32 => PaidRequest) public paidRequests;

    event CredentialCreated(bytes32 indexed credentialId, address indexed recipient, bytes32 transcriptHash, uint64 version);
    event ApprovalRecorded(bytes32 indexed credentialId, uint8 indexed role, address indexed wallet, bytes state, uint64 version);
    event CredentialRevokedRecord(bytes32 indexed credentialId, uint64 version);
    event CredentialCorrected(bytes32 indexed credentialId, bytes32 transcriptHash, uint64 version);
    event DeliveryAuthorized(
        bytes32 indexed credentialId,
        address indexed recipient,
        bytes32 indexed destination,
        bytes32 authorizationId,
        bytes32 transcriptHash,
        uint64 credentialVersion,
        uint64 deliveryNonce
    );
    event RecipientKeyRegistered(bytes32 indexed credentialId, address indexed recipient, bytes32 indexed keyId, uint64 credentialVersion);
    event DeliveryPolicyEvaluated(bytes32 indexed credentialId, bytes1 inputs, bool allowed, uint64 expectedVersion, uint64 currentVersion);
    event InstitutionalWalletsUpdated(address hodWallet, address deanWallet, address registrarWallet);
    event IssuerUpdated(address indexed previousIssuer, address indexed newIssuer);
    event OwnershipTransferStarted(address indexed previousOwner, address indexed newOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event PaymentsWithdrawn(address indexed recipient, uint256 amount);
    event DeliveryPolicyConfigured(address indexed policy);
    event CertifierUpdated(address indexed previousCertifier, address indexed newCertifier);
    event CredentialCertified(bytes32 indexed credentialId, bytes32 indexed evidenceHash, address indexed certifier, uint64 version);
    event PaidRequestRegistered(bytes32 indexed requestId, address indexed requester, bytes32 indexed destination, uint256 amount);
    event PaidRequestDestinationUpdated(bytes32 indexed requestId, bytes32 indexed previousDestination, bytes32 indexed destination);
    event PaidRequestConsumed(bytes32 indexed requestId, bytes32 indexed credentialId, bytes32 authorizationId);

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized(msg.sender);
        _;
    }

    modifier onlyIssuer() {
        if (msg.sender != issuer) revert UnauthorizedIssuer(msg.sender);
        _;
    }

    modifier onlyCertifier() {
        if (msg.sender != certifier) revert UnauthorizedCertifier(msg.sender);
        _;
    }

    modifier nonReentrantWithdrawal() {
        if (withdrawalLock) revert WithdrawalFailed();
        withdrawalLock = true;
        _;
        withdrawalLock = false;
    }

    constructor(
        address processor_,
        uint256 circuitId_,
        address hodWallet_,
        address deanWallet_,
        address registrarWallet_,
        uint256 deliveryFee_
    ) {
        if (processor_ == address(0)) revert InvalidAddress();
        owner = msg.sender;
        issuer = msg.sender;
        certifier = msg.sender;
        processor = processor_;
        circuitId = circuitId_;
        deliveryFee = deliveryFee_;
        _setWallets(hodWallet_, deanWallet_, registrarWallet_);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert InvalidAddress();
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert Unauthorized(msg.sender);
        address previousOwner = owner;
        owner = msg.sender;
        pendingOwner = address(0);
        emit OwnershipTransferred(previousOwner, msg.sender);
    }

    function setInstitutionalWallets(address hodWallet_, address deanWallet_, address registrarWallet_)
        external
        onlyOwner
    {
        _setWallets(hodWallet_, deanWallet_, registrarWallet_);
    }

    function setIssuer(address newIssuer) external onlyOwner {
        if (newIssuer == address(0)) revert InvalidAddress();
        emit IssuerUpdated(issuer, newIssuer);
        issuer = newIssuer;
    }

    /// @notice Set the institutional officer who can certify an already-approved
    /// historical record package. This is deliberately separate from the legacy
    /// HOD/Dean/Registrar review path.
    function setCertifier(address newCertifier) external onlyOwner {
        if (newCertifier == address(0)) revert InvalidAddress();
        emit CertifierUpdated(certifier, newCertifier);
        certifier = newCertifier;
    }

    /// @notice Configure the native TapeOut policy gate exactly once.
    /// @dev The constructor leaves this unset so the adapter can be deployed
    /// with the vault as its authorized caller. Delivery remains disabled
    /// until this one-time configuration is complete.
    function setDeliveryPolicy(address policy) external onlyOwner {
        if (policy == address(0) || deliveryPolicy != address(0)) {
            revert DeliveryPolicyAlreadyConfigured();
        }
        deliveryPolicy = policy;
        emit DeliveryPolicyConfigured(policy);
    }

    function createCredential(bytes32 credentialId, address recipient, bytes32 transcriptHash) external onlyIssuer {
        if (credentialId == bytes32(0) || recipient == address(0)) revert InvalidAddress();
        if (transcriptHash == bytes32(0)) revert InvalidHash();
        if (credentials[credentialId].exists) revert CredentialAlreadyExists(credentialId);

        Credential storage credential = credentials[credentialId];
        credential.transcriptHash = transcriptHash;
        credential.recipient = recipient;
        credential.state = hex"00";
        credential.version = 1;
        credential.exists = true;
        emit CredentialCreated(credentialId, recipient, transcriptHash, credential.version);
    }

    /// @notice Record one authenticated, ordered institutional approval.
    /// @dev `msg.sender` is the authentication proof: only the configured
    /// wallet for the role can generate that role's one-bit circuit input.
    function approve(bytes32 credentialId) external {
        Credential storage credential = _credential(credentialId);
        if (credential.revoked) revert CredentialRevoked(credentialId);
        if (certified[credentialId]) revert CertifiedCredentialCannotUseLegacyApproval(credentialId);

        uint8 role = _roleOf(msg.sender);
        uint8 roleBit = _roleBit(role);
        uint8 oldState = _stateByte(credential.state);
        if ((oldState & roleBit) != 0) revert DuplicateApproval(role);
        if (role == DEAN_ROLE && (oldState & 0x01) == 0) revert OutOfOrder(role, oldState);
        if (role == REGISTRAR_ROLE && (oldState & 0x03) != 0x03) revert OutOfOrder(role, oldState);

        bytes memory input = abi.encodePacked(bytes1(roleBit));
        (bytes memory newState, bytes memory output) = _step(credential.state, input);
        _validateTransition(credential.state, newState, output, oldState | roleBit);

        credential.state = newState;
        credential.version += 1;
        emit ApprovalRecorded(credentialId, role, msg.sender, newState, credential.version);
    }

    /// @notice Certify an existing institutional record package without replaying
    /// historical academic approvals. The evidence hash commits to the encrypted
    /// source package and metadata held by the institution.
    /// @dev The official TapeOut delivery policy remains mandatory after this
    /// certification. The certification flag is application-owned state; it is
    /// not represented as a historical digital signature.
    function certifyImportedCredential(bytes32 credentialId, bytes32 evidenceHash) external onlyCertifier {
        Credential storage credential = _credential(credentialId);
        if (credential.revoked) revert CredentialRevoked(credentialId);
        if (evidenceHash == bytes32(0)) revert CertificationEvidenceMissing();
        if (certified[credentialId]) revert CertificationAlreadyRecorded(credentialId);
        if (_stateByte(credential.state) != 0) revert CertificationAlreadyRecorded(credentialId);
        certified[credentialId] = true;
        certificationEvidenceHash[credentialId] = evidenceHash;
        credential.version += 1;
        emit CredentialCertified(credentialId, evidenceHash, msg.sender, credential.version);
    }

    /// @notice Bind the recipient wallet to one browser/public-key identity.
    /// @dev The transaction itself authenticates the wallet. The key identifier
    ///      is a domain-separated hash of the recipient public key generated by
    ///      the client. Registration is immutable for this credential so a
    ///      forwarded reference cannot replace the intended recipient key.
    function registerRecipientKey(bytes32 credentialId, bytes32 keyId) external {
        Credential storage credential = _credential(credentialId);
        if (credential.revoked) revert CredentialRevoked(credentialId);
        if (msg.sender != credential.recipient) revert UnauthorizedRecipient(msg.sender);
        if (keyId == bytes32(0)) revert InvalidHash();
        if (recipientKeyId[credentialId] != bytes32(0)) revert RecipientKeyAlreadyRegistered(credentialId);
        recipientKeyId[credentialId] = keyId;
        emit RecipientKeyRegistered(credentialId, msg.sender, keyId, credential.version);
    }

    /// @notice Create a paid delivery authorization after the one-time
    /// academic approval. No additional Registrar signature is required.
    function requestDelivery(bytes32 credentialId, bytes32 destination, uint64 expectedVersion, bytes32 keyId)
        external
        payable
        returns (bytes32 authorizationId)
    {
        Credential storage credential = _credential(credentialId);
        return _authorizeDelivery(credentialId, credential, destination, expectedVersion, keyId, msg.value, true);
    }

    /// @notice Register a paid delivery commitment before the issuing record is
    /// available. This is the local MVP's durable request boundary: the payment
    /// is recorded once, while record lookup and TapeOut authorization may run
    /// later when the institution resolves an exception.
    /// @dev This function is also useful for event-driven SaaS orchestration.
    /// It does not certify a credential or authorize delivery by itself.
    function registerPaidRequest(bytes32 requestId, bytes32 destination) external payable {
        if (requestId == bytes32(0) || destination == bytes32(0)) revert InvalidDestination();
        if (paidRequests[requestId].exists) revert PaidRequestAlreadyExists(requestId);
        if (msg.value != deliveryFee) revert IncorrectPayment(deliveryFee, msg.value);
        paidRequests[requestId] = PaidRequest({
            requester: msg.sender,
            destination: destination,
            amount: msg.value,
            exists: true,
            consumed: false
        });
        accruedPayments += msg.value;
        emit PaidRequestRegistered(requestId, msg.sender, destination, msg.value);
    }

    /// @notice Correct the destination of one paid request before delivery is
    /// authorized. The original payment and requester remain unchanged.
    /// @dev This is deliberately narrower than a new request: only the
    /// original requester may update an unconsumed request, and the next
    /// delivery still passes through the same official TapeOut policy gate.
    function updatePaidRequestDestination(bytes32 requestId, bytes32 destination) external {
        if (destination == bytes32(0)) revert InvalidDestination();
        PaidRequest storage paid = paidRequests[requestId];
        if (!paid.exists) revert UnknownPaidRequest(requestId);
        if (paid.consumed) revert PaidRequestAlreadyConsumed(requestId);
        if (paid.requester != msg.sender) revert PaidRequestCallerMismatch(paid.requester, msg.sender);
        if (paid.destination == destination) revert PaidRequestDestinationUnchanged(destination);
        bytes32 previousDestination = paid.destination;
        paid.destination = destination;
        emit PaidRequestDestinationUpdated(requestId, previousDestination, destination);
    }

    /// @notice Consume one previously paid request after a matching credential
    /// becomes available. The same official TapeOut policy gate is mandatory.
    /// No second payment is accepted or required.
    function requestDeliveryForPaidRequest(
        bytes32 requestId,
        bytes32 credentialId,
        bytes32 destination,
        uint64 expectedVersion,
        bytes32 keyId
    ) external returns (bytes32 authorizationId) {
        PaidRequest storage paid = paidRequests[requestId];
        if (!paid.exists) revert UnknownPaidRequest(requestId);
        if (paid.consumed) revert PaidRequestAlreadyConsumed(requestId);
        if (paid.requester != msg.sender) revert PaidRequestCallerMismatch(paid.requester, msg.sender);
        if (paid.destination != destination) revert PaidRequestDestinationMismatch(paid.destination, destination);
        Credential storage credential = _credential(credentialId);
        authorizationId = _authorizeDelivery(credentialId, credential, destination, expectedVersion, keyId, paid.amount, false);
        paid.consumed = true;
        emit PaidRequestConsumed(requestId, credentialId, authorizationId);
    }

    function _authorizeDelivery(
        bytes32 credentialId,
        Credential storage credential,
        bytes32 destination,
        uint64 expectedVersion,
        bytes32 keyId,
        uint256 payment,
        bool collectPayment
    ) internal returns (bytes32 authorizationId) {
        // The four circuit inputs are derived from distinct authenticated
        // conditions. They are not a constant success word:
        // bit 0 = approvals, bit 1 = exact payment, bit 2 = recipient/destination,
        // bit 3 = live credential and caller-supplied current version/key.
        bytes1 policyInputs = _deliveryPolicyInputs(credentialId, credential, msg.sender, destination, payment, expectedVersion, keyId);
        if (deliveryPolicy == address(0)) revert DeliveryPolicyFailure();
        bool allowed;
        try ITapeOutDeliveryPolicy(deliveryPolicy).evaluateComposedAnd(abi.encodePacked(policyInputs)) returns (bool result) {
            allowed = result;
        } catch {
            revert DeliveryPolicyFailure();
        }
        emit DeliveryPolicyEvaluated(credentialId, policyInputs, allowed, expectedVersion, credential.version);
        if (!allowed) _revertDeliveryEligibility(credential, credentialId, destination, expectedVersion, keyId, payment);
        if (deliveryIssuedAtVersion[credentialId][destination] == credential.version) {
            revert DuplicateDelivery(credentialId, destination);
        }

        credential.deliveryNonce += 1;
        if (collectPayment) accruedPayments += payment;
        deliveryIssuedAtVersion[credentialId][destination] = credential.version;
        authorizationId = _authorizationId(credentialId, credential, destination);
        emit DeliveryAuthorized(
            credentialId,
            credential.recipient,
            destination,
            authorizationId,
            credential.transcriptHash,
            credential.version,
            credential.deliveryNonce
        );
    }

    function previewDeliveryPolicyInputs(
        bytes32 credentialId,
        address caller,
        bytes32 destination,
        uint256 payment,
        uint64 expectedVersion,
        bytes32 keyId
    ) external view returns (bytes1) {
        Credential storage credential = _credential(credentialId);
        return _deliveryPolicyInputs(credentialId, credential, caller, destination, payment, expectedVersion, keyId);
    }

    function revokeCredential(bytes32 credentialId) external onlyIssuer {
        Credential storage credential = _credential(credentialId);
        if (credential.revoked) revert AlreadyRevoked(credentialId);
        credential.revoked = true;
        credential.version += 1;
        emit CredentialRevokedRecord(credentialId, credential.version);
    }

    /// @notice Authorized correction creates a new version and requires all
    /// three approvals again. This is the only application reset path.
    function correctCredential(bytes32 credentialId, bytes32 newTranscriptHash) external onlyIssuer {
        if (newTranscriptHash == bytes32(0)) revert InvalidHash();
        Credential storage credential = _credential(credentialId);
        credential.transcriptHash = newTranscriptHash;
        credential.state = hex"00";
        credential.revoked = false;
        certified[credentialId] = false;
        certificationEvidenceHash[credentialId] = bytes32(0);
        credential.version += 1;
        emit CredentialCorrected(credentialId, newTranscriptHash, credential.version);
    }

    function credentialState(bytes32 credentialId) external view returns (bytes memory state, uint64 version, bool revoked) {
        Credential storage credential = _credential(credentialId);
        return (credential.state, credential.version, credential.revoked);
    }

    function credentialDetails(bytes32 credentialId)
        external
        view
        returns (bytes32 transcriptHash, address recipient, uint64 version, uint64 deliveryNonce, bool revoked)
    {
        Credential storage credential = _credential(credentialId);
        return (credential.transcriptHash, credential.recipient, credential.version, credential.deliveryNonce, credential.revoked);
    }

    function isApproved(bytes32 credentialId) external view returns (bool) {
        Credential storage credential = _credential(credentialId);
        return !credential.revoked && _isDeliveryEligible(credentialId, credential);
    }

    function deliveryWasIssued(bytes32 credentialId, bytes32 destination) external view returns (bool) {
        Credential storage credential = _credential(credentialId);
        return deliveryIssuedAtVersion[credentialId][destination] == credential.version;
    }

    /// @notice Reconstruct the exact recipient- and chain-bound authorization
    /// identifier for an issued destination and credential version.
    function computeAuthorizationId(bytes32 credentialId, bytes32 destination, uint64 nonce)
        external
        view
        returns (bytes32)
    {
        Credential storage credential = _credential(credentialId);
        return keccak256(
            abi.encode(
                block.chainid,
                address(this),
                credentialId,
                credential.recipient,
                destination,
                credential.transcriptHash,
                credential.version,
                recipientKeyId[credentialId],
                nonce
            )
        );
    }

    /// @notice Pull accrued delivery payments. The balance is zeroed before
    /// the external call, so a recipient fallback cannot withdraw twice.
    /// There is intentionally no automatic refund: an authorization is a
    /// paid, version-bound request and off-chain delivery settlement is a
    /// separate concern.
    function withdrawPayments(address payable recipient) external onlyOwner nonReentrantWithdrawal {
        if (recipient == address(0)) revert InvalidAddress();
        uint256 amount = accruedPayments;
        if (amount == 0) revert NothingToWithdraw();
        accruedPayments = 0;
        (bool success,) = recipient.call{value: amount}("");
        if (!success) revert WithdrawalFailed();
        emit PaymentsWithdrawn(recipient, amount);
    }

    receive() external payable {
        // Direct transfers are not attributable to a delivery and must not be
        // mistaken for withdrawable application revenue.
        revert Unauthorized(msg.sender);
    }

    function roleOf(address wallet) external view returns (uint8) {
        return _roleOf(wallet);
    }

    function _setWallets(address hodWallet_, address deanWallet_, address registrarWallet_) internal {
        if (hodWallet_ == address(0) || deanWallet_ == address(0) || registrarWallet_ == address(0)) {
            revert InvalidAddress();
        }
        if (hodWallet_ == deanWallet_ || hodWallet_ == registrarWallet_ || deanWallet_ == registrarWallet_) {
            revert DuplicateWallet();
        }
        hodWallet = hodWallet_;
        deanWallet = deanWallet_;
        registrarWallet = registrarWallet_;
        emit InstitutionalWalletsUpdated(hodWallet_, deanWallet_, registrarWallet_);
    }

    function _credential(bytes32 credentialId) internal view returns (Credential storage credential) {
        credential = credentials[credentialId];
        if (!credential.exists) revert UnknownCredential(credentialId);
    }

    function _roleOf(address wallet) internal view returns (uint8) {
        if (wallet == hodWallet) return HOD_ROLE;
        if (wallet == deanWallet) return DEAN_ROLE;
        if (wallet == registrarWallet) return REGISTRAR_ROLE;
        revert Unauthorized(wallet);
    }

    function _roleBit(uint8 role) internal pure returns (uint8) {
        if (role == HOD_ROLE) return 0x01;
        if (role == DEAN_ROLE) return 0x02;
        if (role == REGISTRAR_ROLE) return 0x04;
        revert InvalidRole();
    }

    function _deliveryPolicyInputs(
        bytes32 credentialId,
        Credential storage credential,
        address caller,
        bytes32 destination,
        uint256 payment,
        uint64 expectedVersion,
        bytes32 keyId
    ) internal view returns (bytes1 inputs) {
        uint8 packed;
        if (_isDeliveryEligible(credentialId, credential)) packed |= 0x01;
        if (payment == deliveryFee) packed |= 0x02;
        if (caller == credential.recipient && destination != bytes32(0) && keyId != bytes32(0) && recipientKeyId[credentialId] == keyId) {
            packed |= 0x04;
        }
        if (!credential.revoked && credential.version == expectedVersion) packed |= 0x08;
        return bytes1(packed);
    }

    function _revertDeliveryEligibility(
        Credential storage credential,
        bytes32 credentialId,
        bytes32 destination,
        uint64 expectedVersion,
        bytes32 keyId,
        uint256 payment
    ) internal view {
        if (credential.revoked) revert CredentialRevoked(credentialId);
        if (msg.sender != credential.recipient) revert UnauthorizedRecipient(msg.sender);
        if (payment != deliveryFee) revert IncorrectPayment(deliveryFee, payment);
        if (destination == bytes32(0)) revert InvalidDestination();
        if (!_isDeliveryEligible(credentialId, credential)) revert NotApproved(credentialId);
        if (expectedVersion != credential.version) revert StaleCredentialVersion(expectedVersion, credential.version);
        bytes32 registeredKey = recipientKeyId[credentialId];
        if (registeredKey == bytes32(0)) revert RecipientKeyMissing(credentialId);
        if (registeredKey != keyId) revert RecipientKeyMismatch(registeredKey, keyId);
        revert DeliveryPolicyDenied();
    }

    function _authorizationId(bytes32 credentialId, Credential storage credential, bytes32 destination)
        internal
        view
        returns (bytes32)
    {
        return keccak256(
            abi.encode(
                block.chainid,
                address(this),
                credentialId,
                credential.recipient,
                destination,
                credential.transcriptHash,
                credential.version,
                recipientKeyId[credentialId],
                credential.deliveryNonce
            )
        );
    }

    function _stateByte(bytes memory state) internal pure returns (uint8) {
        if (state.length != 1) revert InvalidState(state);
        uint8 value = uint8(state[0]);
        if ((value & 0xf8) != 0) revert InvalidState(state);
        return value;
    }

    function _isDeliveryEligible(bytes32 credentialId, Credential storage credential) internal view returns (bool) {
        return _stateByte(credential.state) == 0x07 || certified[credentialId];
    }

    function _step(bytes memory state, bytes memory input) internal view returns (bytes memory newState, bytes memory output) {
        try ITapeOutSequential(processor).step(circuitId, state, input) returns (bytes memory nextState, bytes memory result) {
            return (nextState, result);
        } catch {
            revert ProcessorFailure();
        }
    }

    function _validateTransition(bytes memory oldState, bytes memory newState, bytes memory output, uint8 expectedState)
        internal
        pure
    {
        uint8 oldValue = _stateByte(oldState);
        uint8 newValue = _stateByte(newState);
        if ((newValue & oldValue) != oldValue) revert NonMonotonicState(oldState, newState);
        if (newValue != expectedState) revert UnexpectedState(abi.encodePacked(bytes1(expectedState)), newState);
        if (output.length != 1 || (uint8(output[0]) != 0 && uint8(output[0]) != 1)) revert InvalidCircuitOutput(output);
        uint8 expectedOutput = newValue == 0x07 ? 1 : 0;
        if (uint8(output[0]) != expectedOutput) revert InvalidCircuitOutput(output);
    }
}
