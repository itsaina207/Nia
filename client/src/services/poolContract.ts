import { ethers, providers, Contract, Signer } from "ethers";

// ABI pour le contrat LiquidityPool (simplifié)
export const POOL_CONTRACT_ABI = [
  {
    "inputs": [
      {"name": "lpAmount", "type": "uint256"},
      {"name": "minAmountA", "type": "uint256"}, 
      {"name": "minAmountB", "type": "uint256"},
      {"name": "receiver", "type": "address"}
    ],
    "name": "removeLiquidity",
    "outputs": [
      {"name": "amountA", "type": "uint256"},
      {"name": "amountB", "type": "uint256"}
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {"name": "lpAmount", "type": "uint256"}
    ],
    "name": "previewRemoveLiquidity", 
    "outputs": [
      {"name": "amountA", "type": "uint256"},
      {"name": "amountB", "type": "uint256"}
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getReserves",
    "outputs": [
      {"name": "reserveA", "type": "uint256"},
      {"name": "reserveB", "type": "uint256"}
    ],
    "stateMutability": "view", 
    "type": "function"
  }
];

// Adresse du contrat pool (sera mise à jour après déploiement)
export const POOL_CONTRACT_ADDRESS = "0x0000000000000000000000000000000000000000"; // TODO: Update after deployment

/**
 * Service pour interagir avec le pool contract via wallet utilisateur
 */
export class PoolContractService {
  private contract: ethers.Contract | null = null;
  private signer: ethers.Signer | null = null;

  /**
   * Initialize avec le provider du wallet
   */
  async initialize(provider: any): Promise<void> {
    if (!provider) {
      throw new Error("Provider required");
    }

    const ethersProvider = new providers.Web3Provider(provider);
    this.signer = await ethersProvider.getSigner();
    
    this.contract = new Contract(
      POOL_CONTRACT_ADDRESS,
      POOL_CONTRACT_ABI,
      this.signer
    );
  }

  /**
   * Appeler removeLiquidity sur le pool contract
   * @param lpAmount Quantité de LP tokens à brûler
   * @param minAmountA Montant minimum de token A (slippage protection)
   * @param minAmountB Montant minimum de token B (slippage protection)
   * @param receiverAddress Adresse qui recevra les tokens sous-jacents
   * @returns Transaction hash et montants reçus
   */
  async removeLiquidity(
    lpAmount: number,
    minAmountA: number = 0,
    minAmountB: number = 0,
    receiverAddress: string
  ): Promise<{
    transactionHash: string;
    amountA: number;
    amountB: number;
  }> {
    if (!this.contract || !this.signer) {
      throw new Error("Contract not initialized");
    }

    try {
      console.log(`🔄 Calling pool.removeLiquidity(${lpAmount}, ${minAmountA}, ${minAmountB}, ${receiverAddress})`);
      
      // Appeler la fonction removeLiquidity
      const tx = await this.contract.removeLiquidity(
        ethers.utils.parseUnits(lpAmount.toString(), 0), // LP tokens (no decimals)
        ethers.utils.parseUnits(minAmountA.toString(), 0), // Min amount A
        ethers.utils.parseUnits(minAmountB.toString(), 0), // Min amount B  
        receiverAddress
      );

      console.log(`📝 Transaction submitted: ${tx.hash}`);
      console.log("⏳ Waiting for confirmation...");

      // Attendre la confirmation
      const receipt = await tx.wait();
      
      if (!receipt) {
        throw new Error("Transaction receipt not available");
      }

      console.log(`✅ Transaction confirmed in block ${receipt.blockNumber}`);

      // TODO: Parse les événements pour obtenir les montants reçus
      // Pour l'instant, on retourne des valeurs estimées
      const estimatedAmountA = lpAmount; // 1:1 pour l'instant
      const estimatedAmountB = 0;

      return {
        transactionHash: tx.hash,
        amountA: estimatedAmountA,
        amountB: estimatedAmountB
      };

    } catch (error: any) {
      console.error("Error calling removeLiquidity:", error);
      
      // Analyser les erreurs communes
      if (error.code === "ACTION_REJECTED") {
        throw new Error("Transaction annulée par l'utilisateur");
      } else if (error.message?.includes("insufficient")) {
        throw new Error("Tokens insuffisants ou allowance insuffisante");
      } else if (error.message?.includes("slippage")) {
        throw new Error("Slippage trop élevé - augmentez les limites minimum");
      } else {
        throw new Error(error.message || "Erreur lors de l'appel au pool contract");
      }
    }
  }

  /**
   * Preview des montants que l'utilisateur recevra
   */
  async previewRemoveLiquidity(lpAmount: number): Promise<{
    amountA: number;
    amountB: number;
  }> {
    if (!this.contract) {
      throw new Error("Contract not initialized");
    }

    try {
      const result = await this.contract.previewRemoveLiquidity(
        ethers.utils.parseUnits(lpAmount.toString(), 0)
      );

      return {
        amountA: parseInt(result[0].toString()),
        amountB: parseInt(result[1].toString())
      };

    } catch (error: any) {
      console.error("Error previewing removeLiquidity:", error);
      // Fallback: estimation 1:1
      return {
        amountA: lpAmount,
        amountB: 0
      };
    }
  }

  /**
   * Obtenir les réserves du pool
   */
  async getReserves(): Promise<{
    reserveA: number;
    reserveB: number;
  }> {
    if (!this.contract) {
      throw new Error("Contract not initialized");
    }

    try {
      const result = await this.contract.getReserves();

      return {
        reserveA: parseInt(result[0].toString()),
        reserveB: parseInt(result[1].toString())
      };

    } catch (error: any) {
      console.error("Error getting reserves:", error);
      return {
        reserveA: 0,
        reserveB: 0
      };
    }
  }

  /**
   * Vérifier si le contract est initialisé
   */
  isInitialized(): boolean {
    return this.contract !== null && this.signer !== null;
  }
}