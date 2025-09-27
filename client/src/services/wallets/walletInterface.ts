import { AccountId, ContractId, TokenId, TransactionId } from "@hashgraph/sdk";
import { ContractFunctionParameterBuilder } from "./contractFunctionParameterBuilder";

export interface WalletInterface {
  executeContractFunction: (contractId: ContractId, functionName: string, functionParameters: ContractFunctionParameterBuilder, gasLimit: number) => Promise<TransactionId | string | null>;
  disconnect: () => void;
  transferHBAR: (toAddress: AccountId, amount: number) => Promise<TransactionId | string | null>;
  transferFungibleToken: (toAddress: AccountId, tokenId: TokenId, amount: number) => Promise<TransactionId | string | null>;
  transferNonFungibleToken: (toAddress: AccountId, tokenId: TokenId, serialNumber: number) => Promise<TransactionId | string | null>;
  associateToken: (tokenId: TokenId) => Promise<TransactionId | string | null>;
  
  // Token Management
  createToken: (name: string, symbol: string, initialSupply: number) => Promise<TransactionId | string | null>;
  mintToken: (tokenId: TokenId, amount: number) => Promise<TransactionId | string | null>;
  burnToken: (tokenId: TokenId, amount: number) => Promise<TransactionId | string | null>;
  
  // Token Allowance
  approveTokenAllowance: (spenderAccountId: string, tokenId: string, amount: number) => Promise<TransactionId | string | null>;
  
  // Scheduled Transactions for Meta-Transactions
  createScheduledTokenTransfer: (tokenId: string, toAccountId: string, amount: number) => Promise<TransactionId | string | null>;
  
  // Create and sign scheduled token association
  createScheduledTokenAssociation: (tokenId: string) => Promise<{
    scheduleId: string;
    transactionId: string;
  }>;

  // Escrow Management
  createEscrowDeposit: (freelancerAddress: AccountId, amount: number, jobId: string) => Promise<{
    scheduleId: string;
    transactionId: string;
  }>;
}