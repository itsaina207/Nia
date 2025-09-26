// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title EscrowContract
 * @dev Smart contract for secure escrow payments on Hedera for the Nia marketplace
 * Handles USDC deposits, releases, and dispute resolution for gig economy transactions
 */
contract EscrowContract is ReentrancyGuard, Ownable {
    
    // USDC token contract address on Hedera testnet
    IERC20 public immutable usdcToken;
    
    // Arbitrator for dispute resolution
    address public arbitrator;
    
    // Fee percentage (100 = 1%)
    uint256 public feePercentage = 250; // 2.5%
    
    enum EscrowStatus {
        PENDING,
        FUNDED,
        COMPLETED,
        DISPUTED,
        CANCELLED,
        REFUNDED
    }
    
    struct Escrow {
        address client;
        address freelancer;
        uint256 amount;
        EscrowStatus status;
        uint256 createdAt;
        uint256 deadline;
        string jobId;
        bool clientApproved;
        bool freelancerDelivered;
        string disputeReason;
    }
    
    // Mapping from escrow ID to escrow details
    mapping(bytes32 => Escrow) public escrows;
    
    // Events
    event EscrowCreated(
        bytes32 indexed escrowId,
        address indexed client,
        address indexed freelancer,
        uint256 amount,
        string jobId
    );
    
    event EscrowFunded(
        bytes32 indexed escrowId,
        address indexed client,
        uint256 amount
    );
    
    event EscrowCompleted(
        bytes32 indexed escrowId,
        address indexed freelancer,
        uint256 amount,
        uint256 fee
    );
    
    event EscrowDisputed(
        bytes32 indexed escrowId,
        address indexed initiator,
        string reason
    );
    
    event EscrowRefunded(
        bytes32 indexed escrowId,
        address indexed client,
        uint256 amount
    );
    
    event WorkDelivered(
        bytes32 indexed escrowId,
        address indexed freelancer
    );
    
    event ClientApproval(
        bytes32 indexed escrowId,
        address indexed client
    );
    
    constructor(address _usdcToken, address _arbitrator, address _owner) Ownable(_owner) {
        usdcToken = IERC20(_usdcToken);
        arbitrator = _arbitrator;
    }
    
    /**
     * @dev Create a new escrow contract
     * @param _freelancer Address of the freelancer
     * @param _amount Amount of USDC to be escrowed
     * @param _deadline Deadline for work completion
     * @param _jobId Job ID from the marketplace
     */
    function createEscrow(
        address _freelancer,
        uint256 _amount,
        uint256 _deadline,
        string memory _jobId
    ) external returns (bytes32) {
        require(_freelancer != address(0), "Invalid freelancer address");
        require(_amount > 0, "Amount must be greater than 0");
        require(_deadline > block.timestamp, "Deadline must be in the future");
        
        bytes32 escrowId = keccak256(
            abi.encodePacked(
                msg.sender,
                _freelancer,
                _amount,
                block.timestamp,
                _jobId
            )
        );
        
        require(escrows[escrowId].client == address(0), "Escrow already exists");
        
        escrows[escrowId] = Escrow({
            client: msg.sender,
            freelancer: _freelancer,
            amount: _amount,
            status: EscrowStatus.PENDING,
            createdAt: block.timestamp,
            deadline: _deadline,
            jobId: _jobId,
            clientApproved: false,
            freelancerDelivered: false,
            disputeReason: ""
        });
        
        emit EscrowCreated(escrowId, msg.sender, _freelancer, _amount, _jobId);
        
        return escrowId;
    }
    
    /**
     * @dev Fund the escrow with USDC tokens
     * @param _escrowId The escrow ID
     */
    function fundEscrow(bytes32 _escrowId) external nonReentrant {
        Escrow storage escrow = escrows[_escrowId];
        require(escrow.client == msg.sender, "Only client can fund escrow");
        require(escrow.status == EscrowStatus.PENDING, "Escrow not in pending status");
        
        // Transfer USDC from client to this contract
        require(
            usdcToken.transferFrom(msg.sender, address(this), escrow.amount),
            "USDC transfer failed"
        );
        
        escrow.status = EscrowStatus.FUNDED;
        
        emit EscrowFunded(_escrowId, msg.sender, escrow.amount);
    }
    
    /**
     * @dev Freelancer marks work as delivered
     * @param _escrowId The escrow ID
     */
    function deliverWork(bytes32 _escrowId) external {
        Escrow storage escrow = escrows[_escrowId];
        require(escrow.freelancer == msg.sender, "Only freelancer can deliver work");
        require(escrow.status == EscrowStatus.FUNDED, "Escrow not funded");
        require(block.timestamp <= escrow.deadline, "Deadline passed");
        
        escrow.freelancerDelivered = true;
        
        emit WorkDelivered(_escrowId, msg.sender);
    }
    
    /**
     * @dev Client approves the delivered work
     * @param _escrowId The escrow ID
     */
    function approveWork(bytes32 _escrowId) external {
        Escrow storage escrow = escrows[_escrowId];
        require(escrow.client == msg.sender, "Only client can approve work");
        require(escrow.status == EscrowStatus.FUNDED, "Escrow not funded");
        require(escrow.freelancerDelivered, "Work not delivered yet");
        
        escrow.clientApproved = true;
        
        emit ClientApproval(_escrowId, msg.sender);
        
        // Automatically complete escrow if both conditions are met
        _completeEscrow(_escrowId);
    }
    
    /**
     * @dev Complete the escrow and release funds to freelancer
     * @param _escrowId The escrow ID
     */
    function _completeEscrow(bytes32 _escrowId) internal {
        Escrow storage escrow = escrows[_escrowId];
        require(escrow.status == EscrowStatus.FUNDED, "Escrow not funded");
        require(escrow.freelancerDelivered && escrow.clientApproved, "Conditions not met");
        
        escrow.status = EscrowStatus.COMPLETED;
        
        // Calculate fee and payment amounts
        uint256 fee = (escrow.amount * feePercentage) / 10000;
        uint256 payment = escrow.amount - fee;
        
        // Transfer payment to freelancer
        require(
            usdcToken.transfer(escrow.freelancer, payment),
            "Payment transfer failed"
        );
        
        // Transfer fee to contract owner (platform)
        require(
            usdcToken.transfer(owner(), fee),
            "Fee transfer failed"
        );
        
        emit EscrowCompleted(_escrowId, escrow.freelancer, payment, fee);
    }
    
    /**
     * @dev Initiate a dispute
     * @param _escrowId The escrow ID
     * @param _reason Reason for the dispute
     */
    function initiateDispute(bytes32 _escrowId, string memory _reason) external {
        Escrow storage escrow = escrows[_escrowId];
        require(
            escrow.client == msg.sender || escrow.freelancer == msg.sender,
            "Only client or freelancer can initiate dispute"
        );
        require(escrow.status == EscrowStatus.FUNDED, "Escrow not funded");
        
        escrow.status = EscrowStatus.DISPUTED;
        escrow.disputeReason = _reason;
        
        emit EscrowDisputed(_escrowId, msg.sender, _reason);
    }
    
    /**
     * @dev Resolve dispute (arbitrator only)
     * @param _escrowId The escrow ID
     * @param _releaseToFreelancer If true, release to freelancer; if false, refund to client
     */
    function resolveDispute(bytes32 _escrowId, bool _releaseToFreelancer) external {
        require(msg.sender == arbitrator, "Only arbitrator can resolve disputes");
        
        Escrow storage escrow = escrows[_escrowId];
        require(escrow.status == EscrowStatus.DISPUTED, "Escrow not disputed");
        
        if (_releaseToFreelancer) {
            escrow.status = EscrowStatus.COMPLETED;
            
            // Calculate fee and payment amounts
            uint256 fee = (escrow.amount * feePercentage) / 10000;
            uint256 payment = escrow.amount - fee;
            
            // Transfer payment to freelancer
            require(
                usdcToken.transfer(escrow.freelancer, payment),
                "Payment transfer failed"
            );
            
            // Transfer fee to contract owner
            require(
                usdcToken.transfer(owner(), fee),
                "Fee transfer failed"
            );
            
            emit EscrowCompleted(_escrowId, escrow.freelancer, payment, fee);
        } else {
            escrow.status = EscrowStatus.REFUNDED;
            
            // Refund full amount to client (no fee taken in dispute refund)
            require(
                usdcToken.transfer(escrow.client, escrow.amount),
                "Refund transfer failed"
            );
            
            emit EscrowRefunded(_escrowId, escrow.client, escrow.amount);
        }
    }
    
    /**
     * @dev Cancel escrow before funding (client only)
     * @param _escrowId The escrow ID
     */
    function cancelEscrow(bytes32 _escrowId) external {
        Escrow storage escrow = escrows[_escrowId];
        require(escrow.client == msg.sender, "Only client can cancel");
        require(escrow.status == EscrowStatus.PENDING, "Can only cancel pending escrow");
        
        escrow.status = EscrowStatus.CANCELLED;
    }
    
    /**
     * @dev Emergency refund if deadline passed and work not delivered
     * @param _escrowId The escrow ID
     */
    function emergencyRefund(bytes32 _escrowId) external {
        Escrow storage escrow = escrows[_escrowId];
        require(escrow.client == msg.sender, "Only client can request emergency refund");
        require(escrow.status == EscrowStatus.FUNDED, "Escrow not funded");
        require(block.timestamp > escrow.deadline + 7 days, "Must wait 7 days after deadline");
        require(!escrow.freelancerDelivered, "Work already delivered");
        
        escrow.status = EscrowStatus.REFUNDED;
        
        // Refund full amount to client
        require(
            usdcToken.transfer(escrow.client, escrow.amount),
            "Refund transfer failed"
        );
        
        emit EscrowRefunded(_escrowId, escrow.client, escrow.amount);
    }
    
    /**
     * @dev Get escrow details
     * @param _escrowId The escrow ID
     */
    function getEscrow(bytes32 _escrowId) external view returns (
        address client,
        address freelancer,
        uint256 amount,
        EscrowStatus status,
        uint256 createdAt,
        uint256 deadline,
        string memory jobId,
        bool clientApproved,
        bool freelancerDelivered,
        string memory disputeReason
    ) {
        Escrow memory escrow = escrows[_escrowId];
        return (
            escrow.client,
            escrow.freelancer,
            escrow.amount,
            escrow.status,
            escrow.createdAt,
            escrow.deadline,
            escrow.jobId,
            escrow.clientApproved,
            escrow.freelancerDelivered,
            escrow.disputeReason
        );
    }
    
    /**
     * @dev Update arbitrator (owner only)
     * @param _newArbitrator New arbitrator address
     */
    function updateArbitrator(address _newArbitrator) external onlyOwner {
        arbitrator = _newArbitrator;
    }
    
    /**
     * @dev Update fee percentage (owner only)
     * @param _newFeePercentage New fee percentage (100 = 1%)
     */
    function updateFeePercentage(uint256 _newFeePercentage) external onlyOwner {
        require(_newFeePercentage <= 1000, "Fee cannot exceed 10%");
        feePercentage = _newFeePercentage;
    }
}