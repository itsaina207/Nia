import {
  Client,
  PrivateKey,
  AccountId,
  ContractCreateFlow,
  ContractExecuteTransaction,
  ContractCallQuery,
  Hbar,
  ContractId,
  TokenId,
  ContractFunctionParameters,
  TokenAssociateTransaction,
  TokenUpdateTransaction,
  TokenSupplyType,
  TokenType,
  AccountAllowanceApproveTransaction,
  TransferTransaction
} from "@hashgraph/sdk";
import fs from "fs";
import path from "path";

export class PoolService {
  private client: Client;
  private operatorId: AccountId;
  private operatorKey: PrivateKey;
  private poolContractId: ContractId | null = null;

  constructor() {
    // Initialize Hedera client
    this.operatorId = AccountId.fromString(process.env.HEDERA_ACCOUNT_ID!);
    this.operatorKey = PrivateKey.fromString(process.env.HEDERA_PRIVATE_KEY!);
    
    this.client = Client.forTestnet().setOperator(this.operatorId, this.operatorKey);
  }

  /**
   * Deploy the LiquidityPool smart contract
   */
  async deployPoolContract(): Promise<{ success: boolean; contractId?: string; error?: string }> {
    try {
      // Token IDs
      const LP_TOKEN_ID = "0.0.6890233";     // LP aMGA Stablecoin token
      const UNDERLYING_A_ID = "0.0.6887879"; // MGA Stablecoin token
      const UNDERLYING_B_ID = "0.0.6887879"; // Pour l'instant même token (MGA)

      console.log("🚀 Deploying LiquidityPool contract...");

      // Read the compiled contract bytecode
      // Note: You would need to compile the Solidity contract first
      // For now, we'll create a placeholder that shows the deployment structure
      
      const contractBytecode = "0x608060405234801561001057600080fd5b50..."; // This would be the actual compiled bytecode
      
      // Deploy the contract
      const contractCreateTransaction = new ContractCreateFlow()
        .setGas(300000)
        .setBytecode(contractBytecode)
        .setConstructorParameters(
          new ContractFunctionParameters()
            .addAddress(LP_TOKEN_ID)
            .addAddress(UNDERLYING_A_ID) 
            .addAddress(UNDERLYING_B_ID)
        );

      const contractCreateResult = await contractCreateTransaction.execute(this.client);
      const contractCreateReceipt = await contractCreateResult.getReceipt(this.client);
      
      if (contractCreateReceipt.contractId) {
        this.poolContractId = contractCreateReceipt.contractId;
        console.log(`✅ Pool contract deployed at: ${this.poolContractId.toString()}`);
        
        // Transfer Supply Key of LP token to the contract
        await this.transferSupplyKeyToContract(LP_TOKEN_ID);
        
        return {
          success: true,
          contractId: this.poolContractId.toString()
        };
      } else {
        throw new Error("Contract deployment failed");
      }

    } catch (error: any) {
      console.error("Error deploying pool contract:", error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Transfer Supply Key of LP token to the pool contract
   */
  private async transferSupplyKeyToContract(tokenId: string): Promise<void> {
    try {
      console.log(`🔑 Transferring Supply Key of ${tokenId} to pool contract...`);
      
      if (!this.poolContractId) {
        throw new Error("Pool contract not deployed");
      }

      // Update token to set the contract as the new supply key holder
      const tokenUpdateTransaction = new TokenUpdateTransaction()
        .setTokenId(TokenId.fromString(tokenId))
        .setSupplyKey(this.poolContractId) // Contract becomes the supply key holder
        .setTreasuryAccountId(AccountId.fromEvmAddress(0, 0, this.poolContractId.toSolidityAddress())); // Contract becomes treasury

      const tokenUpdateResult = await tokenUpdateTransaction.execute(this.client);
      const tokenUpdateReceipt = await tokenUpdateResult.getReceipt(this.client);
      
      console.log(`✅ Supply Key transferred. Transaction: ${tokenUpdateResult.transactionId?.toString()}`);
      
    } catch (error: any) {
      console.error("Error transferring supply key:", error);
      throw error;
    }
  }

  /**
   * Call removeLiquidity function on the pool contract
   */
  async removeLiquidity(
    userAccountId: string,
    lpAmount: number,
    minAmountA: number = 0,
    minAmountB: number = 0
  ): Promise<{ success: boolean; transactionId?: string; error?: string; amountA?: number; amountB?: number }> {
    try {
      if (!this.poolContractId) {
        throw new Error("Pool contract not deployed. Call deployPoolContract() first.");
      }

      console.log(`🔄 Calling removeLiquidity for ${lpAmount} LP tokens...`);

      // Execute removeLiquidity function
      const contractExecuteTransaction = new ContractExecuteTransaction()
        .setContractId(this.poolContractId)
        .setGas(200000)
        .setFunction(
          "removeLiquidity",
          new ContractFunctionParameters()
            .addUint256(lpAmount)
            .addUint256(minAmountA)
            .addUint256(minAmountB)
            .addAddress(userAccountId) // receiver
        );

      const contractExecuteResult = await contractExecuteTransaction.execute(this.client);
      const contractExecuteReceipt = await contractExecuteResult.getReceipt(this.client);

      if (contractExecuteReceipt.status.toString() === "SUCCESS") {
        console.log(`✅ removeLiquidity successful. Transaction: ${contractExecuteResult.transactionId?.toString()}`);
        
        // TODO: Parse return values (amountA, amountB) from contract execution result
        // For now, we'll calculate estimated amounts
        const estimatedAmountA = lpAmount; // 1:1 for now
        const estimatedAmountB = 0;        // 0 for second asset for now

        return {
          success: true,
          transactionId: contractExecuteResult.transactionId?.toString(),
          amountA: estimatedAmountA,
          amountB: estimatedAmountB
        };
      } else {
        throw new Error(`Contract execution failed: ${contractExecuteReceipt.status.toString()}`);
      }

    } catch (error: any) {
      console.error("Error calling removeLiquidity:", error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Preview what amounts user would receive for removing liquidity
   */
  async previewRemoveLiquidity(lpAmount: number): Promise<{ amountA: number; amountB: number }> {
    try {
      if (!this.poolContractId) {
        throw new Error("Pool contract not deployed");
      }

      // Call previewRemoveLiquidity view function
      const contractCallQuery = new ContractCallQuery()
        .setContractId(this.poolContractId)
        .setGas(100000)
        .setFunction(
          "previewRemoveLiquidity",
          new ContractFunctionParameters().addUint256(lpAmount)
        );

      const contractCallResult = await contractCallQuery.execute(this.client);
      
      // TODO: Parse the return values from contractCallResult
      // For now, return estimated values
      return {
        amountA: lpAmount, // 1:1 for now
        amountB: 0         // 0 for second asset for now
      };

    } catch (error: any) {
      console.error("Error previewing removeLiquidity:", error);
      return {
        amountA: 0,
        amountB: 0
      };
    }
  }

  /**
   * Get pool reserves
   */
  async getReserves(): Promise<{ reserveA: number; reserveB: number }> {
    try {
      if (!this.poolContractId) {
        throw new Error("Pool contract not deployed");
      }

      const contractCallQuery = new ContractCallQuery()
        .setContractId(this.poolContractId)
        .setGas(100000)
        .setFunction("getReserves");

      const contractCallResult = await contractCallQuery.execute(this.client);
      
      // TODO: Parse the return values
      // For now, return placeholder values
      return {
        reserveA: 1000000, // 1M MGA tokens
        reserveB: 0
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
   * Set the pool contract ID if already deployed
   */
  setPoolContractId(contractId: string): void {
    this.poolContractId = ContractId.fromString(contractId);
  }

  /**
   * Get the current pool contract ID
   */
  getPoolContractId(): string | null {
    return this.poolContractId?.toString() || null;
  }
}