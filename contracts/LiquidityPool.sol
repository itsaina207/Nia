// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

// Interface pour les precompiles HTS Hedera (0x167)
interface IHederaTokenService {
    function transferToken(address token, address from, address to, int64 amount) external returns (int256 responseCode);
    function transferFrom(address token, address spender, address from, address to, int64 amount) external returns (int256 responseCode);
    function burnToken(address token, int64 amount, int64[] memory serialNumbers) external returns (int256 responseCode);
    function associateTokens(address account, address[] memory tokens) external returns (int256 responseCode);
    function isAssociated(address account, address token) external view returns (bool associated);
}

// Interface pour ERC20 standard (pour approve/allowance)
interface IERC20 {
    function approve(address spender, uint256 amount) external returns (bool);
    function allowance(address owner, address spender) external view returns (uint256);
    function balanceOf(address account) external view returns (uint256);
    function totalSupply() external view returns (uint256);
}

/**
 * @title LiquidityPool - Pool AMM pour LP tokens MGA
 * @dev Ce contrat détient les Supply Keys des LP tokens et gère la liquidité
 */
contract LiquidityPool {
    // Precompile HTS address
    address constant HTS_PRECOMPILE = address(0x167);
    IHederaTokenService constant HTS = IHederaTokenService(HTS_PRECOMPILE);
    
    // Token addresses
    address public immutable LP_TOKEN;      // 0.0.6890233 - LP aMGA Stablecoin token
    address public immutable UNDERLYING_A; // 0.0.6887879 - MGA Stablecoin token
    address public immutable UNDERLYING_B; // Autre actif (pour l'instant = MGA aussi)
    
    // Pool reserves
    uint256 public reserveA;
    uint256 public reserveB;
    
    // Events
    event LiquidityRemoved(
        address indexed user,
        uint256 lpTokensBurned,
        uint256 amountA,
        uint256 amountB
    );
    
    // Owner pour les fonctions admin
    address public owner;
    
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }
    
    constructor(
        address _lpToken,
        address _underlyingA,
        address _underlyingB
    ) {
        LP_TOKEN = _lpToken;
        UNDERLYING_A = _underlyingA;
        UNDERLYING_B = _underlyingB;
        owner = msg.sender;
    }
    
    /**
     * @dev Fonction principale : Remove Liquidity en un seul appel
     * @param lpAmount Quantité de LP tokens à brûler
     * @param minAmountA Quantité minimum de tokenA à recevoir (slippage protection)
     * @param minAmountB Quantité minimum de tokenB à recevoir (slippage protection)
     * @param receiver Adresse qui recevra les tokens sous-jacents
     */
    function removeLiquidity(
        uint256 lpAmount,
        uint256 minAmountA,
        uint256 minAmountB,
        address receiver
    ) external returns (uint256 amountA, uint256 amountB) {
        require(lpAmount > 0, "Amount must be > 0");
        require(receiver != address(0), "Invalid receiver");
        
        // 1. Vérifier que l'utilisateur a assez de LP tokens
        uint256 userBalance = IERC20(LP_TOKEN).balanceOf(msg.sender);
        require(userBalance >= lpAmount, "Insufficient LP tokens");
        
        // 2. Vérifier que le receiver est associé aux tokens sous-jacents
        require(HTS.isAssociated(receiver, UNDERLYING_A), "Receiver not associated to token A");
        require(HTS.isAssociated(receiver, UNDERLYING_B), "Receiver not associated to token B");
        
        // 3. Transfer LP tokens de l'utilisateur vers le pool
        // L'utilisateur doit avoir fait approve() avant d'appeler cette fonction
        uint256 allowance = IERC20(LP_TOKEN).allowance(msg.sender, address(this));
        require(allowance >= lpAmount, "Insufficient allowance");
        
        int256 transferResult = HTS.transferFrom(
            LP_TOKEN,
            address(this),  // spender (ce contrat)
            msg.sender,     // from (utilisateur)
            address(this),  // to (pool)
            int64(uint64(lpAmount))
        );
        require(transferResult == 22, "Transfer failed"); // SUCCESS = 22
        
        // 4. Calculer la part à retourner
        uint256 totalSupply = IERC20(LP_TOKEN).totalSupply();
        require(totalSupply > 0, "No liquidity");
        
        // share = lpAmount / totalSupply
        amountA = (lpAmount * reserveA) / totalSupply;
        amountB = (lpAmount * reserveB) / totalSupply;
        
        // 5. Vérifier slippage protection
        require(amountA >= minAmountA, "Insufficient amount A");
        require(amountB >= minAmountB, "Insufficient amount B");
        
        // 6. Brûler les LP tokens (le pool a la Supply Key)
        int64[] memory serialNumbers = new int64[](0); // Pas de NFTs
        int256 burnResult = HTS.burnToken(
            LP_TOKEN,
            int64(uint64(lpAmount)),
            serialNumbers
        );
        require(burnResult == 22, "Burn failed"); // SUCCESS = 22
        
        // 7. Transférer les actifs sous-jacents au receiver
        if (amountA > 0) {
            int256 transferAResult = HTS.transferToken(
                UNDERLYING_A,
                address(this), // from (pool)
                receiver,      // to (receiver)
                int64(uint64(amountA))
            );
            require(transferAResult == 22, "Transfer A failed");
            reserveA -= amountA;
        }
        
        if (amountB > 0) {
            int256 transferBResult = HTS.transferToken(
                UNDERLYING_B,
                address(this), // from (pool)
                receiver,      // to (receiver)
                int64(uint64(amountB))
            );
            require(transferBResult == 22, "Transfer B failed");
            reserveB -= amountB;
        }
        
        // 8. Émettre event
        emit LiquidityRemoved(receiver, lpAmount, amountA, amountB);
        
        return (amountA, amountB);
    }
    
    /**
     * @dev Ajouter de la liquidité au pool (fonction admin pour maintenir les réserves)
     */
    function addLiquidity(uint256 amountA, uint256 amountB) external onlyOwner {
        if (amountA > 0) {
            int256 transferAResult = HTS.transferFrom(
                UNDERLYING_A,
                address(this),
                msg.sender,
                address(this),
                int64(uint64(amountA))
            );
            require(transferAResult == 22, "Transfer A failed");
            reserveA += amountA;
        }
        
        if (amountB > 0) {
            int256 transferBResult = HTS.transferFrom(
                UNDERLYING_B,
                address(this),
                msg.sender,
                address(this),
                int64(uint64(amountB))
            );
            require(transferBResult == 22, "Transfer B failed");
            reserveB += amountB;
        }
    }
    
    /**
     * @dev Mettre à jour les réserves manuellement (fonction admin)
     */
    function updateReserves(uint256 newReserveA, uint256 newReserveB) external onlyOwner {
        reserveA = newReserveA;
        reserveB = newReserveB;
    }
    
    /**
     * @dev Obtenir les réserves actuelles
     */
    function getReserves() external view returns (uint256, uint256) {
        return (reserveA, reserveB);
    }
    
    /**
     * @dev Calculer le montant que l'utilisateur recevra pour une quantité de LP tokens
     */
    function previewRemoveLiquidity(uint256 lpAmount) external view returns (uint256 amountA, uint256 amountB) {
        uint256 totalSupply = IERC20(LP_TOKEN).totalSupply();
        if (totalSupply == 0) return (0, 0);
        
        amountA = (lpAmount * reserveA) / totalSupply;
        amountB = (lpAmount * reserveB) / totalSupply;
    }
}