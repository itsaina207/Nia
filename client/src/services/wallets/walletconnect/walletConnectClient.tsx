import { WalletConnectContext } from "../../../contexts/WalletConnectContext";
import { useCallback, useContext, useEffect } from 'react';
import { WalletInterface } from "../walletInterface";
import { AccountId, ContractExecuteTransaction, ContractId, LedgerId, TokenAssociateTransaction, TokenId, Transaction, TransactionId, TransferTransaction, Client, Hbar, TokenCreateTransaction, TokenMintTransaction, TokenBurnTransaction, TokenSupplyType, TokenType, PrivateKey, PublicKey, AccountAllowanceApproveTransaction, ScheduleCreateTransaction } from "@hashgraph/sdk";
import { ContractFunctionParameterBuilder } from "../contractFunctionParameterBuilder";
import { appConfig } from "../../../config";
import { SignClientTypes } from "@walletconnect/types";
import { DAppConnector, HederaJsonRpcMethod, HederaSessionEvent, HederaChainId, SignAndExecuteTransactionParams, transactionToBase64String } from "@hashgraph/hedera-wallet-connect";
import EventEmitter from "events";

// Created refreshEvent because `dappConnector.walletConnectClient.on(eventName, syncWithWalletConnectContext)` would not call syncWithWalletConnectContext
// Reference usage from walletconnect implementation https://github.com/hashgraph/hedera-wallet-connect/blob/main/src/lib/dapp/index.ts#L120C1-L124C9
const refreshEvent = new EventEmitter();

// Create a new project in walletconnect cloud to generate a project id
const walletConnectProjectId = "377d75bb6f86a2ffd427d032ff6ea7d3";
const currentNetworkConfig = appConfig.networks.testnet;
const hederaNetwork = currentNetworkConfig.network;
const hederaClient = Client.forName(hederaNetwork);

// Adapted from walletconnect dapp example:
// https://github.com/hashgraph/hedera-wallet-connect/blob/main/src/examples/typescript/dapp/main.ts#L87C1-L101C4
const metadata: SignClientTypes.Metadata = {
  name: "Nia - Mobile money onchain",
  description: "Mobile money tokenization platform",
  url: window.location.origin,
  icons: [window.location.origin + "/nia-logo.svg"],
}
const dappConnector = new DAppConnector(
  metadata,
  LedgerId.fromString(hederaNetwork),
  walletConnectProjectId,
  Object.values(HederaJsonRpcMethod),
  [HederaSessionEvent.ChainChanged, HederaSessionEvent.AccountsChanged],
  [HederaChainId.Testnet],
);

// ensure walletconnect is initialized only once
let walletConnectInitPromise: Promise<void> | undefined = undefined;
const initializeWalletConnect = async () => {
  if (walletConnectInitPromise === undefined) {
    walletConnectInitPromise = dappConnector.init().catch((error) => {
      // Handle pairing errors by clearing invalid data
      if (error.message?.includes("pairing") || error.message?.includes("Record was recently deleted")) {
        console.warn("Clearing invalid WalletConnect pairing data:", error.message);
        // Clear WalletConnect data from localStorage
        Object.keys(localStorage).forEach(key => {
          if (key.startsWith('wc@2') || key.startsWith('walletconnect')) {
            localStorage.removeItem(key);
          }
        });
        // Reset the promise so it can be retried
        walletConnectInitPromise = undefined;
      }
      throw error;
    });
  }
  await walletConnectInitPromise;
};

export const openWalletConnectModal = async () => {
  await initializeWalletConnect();
  await dappConnector.openModal().then((x) => {
    refreshEvent.emit("sync");
  });
};

class WalletConnectWallet implements WalletInterface {
  private getSigner() {
    if (dappConnector.signers.length === 0) {
      throw new Error('No signers found!');
    }
    return dappConnector.signers[0];
  }

  private getAccountId() {
    // Need to convert from walletconnect's AccountId to hashgraph/sdk's AccountId because walletconnect's AccountId and hashgraph/sdk's AccountId are not the same!
    return AccountId.fromString(this.getSigner().getAccountId().toString());
  }

  async transferHBAR(toAddress: AccountId, amount: number) {
    const transferHBARTransaction = new TransferTransaction()
      .addHbarTransfer(this.getAccountId(), new Hbar(-amount))
      .addHbarTransfer(toAddress, new Hbar(amount));

    const signer = this.getSigner();
    await transferHBARTransaction.freezeWithSigner(signer);
    const txResult = await transferHBARTransaction.executeWithSigner(signer);
    return txResult ? txResult.transactionId.toString() : null;
  }

  async transferFungibleToken(toAddress: AccountId, tokenId: TokenId, amount: number) {
    const transferTokenTransaction = new TransferTransaction()
      .addTokenTransfer(tokenId, this.getAccountId(), -amount)
      .addTokenTransfer(tokenId, toAddress.toString(), amount);

    const signer = this.getSigner();
    await transferTokenTransaction.freezeWithSigner(signer);
    const txResult = await transferTokenTransaction.executeWithSigner(signer);
    return txResult ? txResult.transactionId.toString() : null;
  }

  async transferNonFungibleToken(toAddress: AccountId, tokenId: TokenId, serialNumber: number) {
    const transferTokenTransaction = new TransferTransaction()
      .addNftTransfer(tokenId, serialNumber, this.getAccountId(), toAddress);

    const signer = this.getSigner();
    await transferTokenTransaction.freezeWithSigner(signer);
    const txResult = await transferTokenTransaction.executeWithSigner(signer);
    return txResult ? txResult.transactionId.toString() : null;
  }

  async associateToken(tokenId: TokenId) {
    const associateTokenTransaction = new TokenAssociateTransaction()
      .setAccountId(this.getAccountId())
      .setTokenIds([tokenId]);

    const signer = this.getSigner();
    await associateTokenTransaction.freezeWithSigner(signer);
    const txResult = await associateTokenTransaction.executeWithSigner(signer);
    return txResult ? txResult.transactionId.toString() : null;
  }

  // Token Management
  async createToken(name: string, symbol: string, initialSupply: number): Promise<TransactionId | string | null> {
    const signer = this.getSigner();
    const accountId = this.getAccountId();

    const tokenCreateTx = new TokenCreateTransaction()
      .setTokenName(name)
      .setTokenSymbol(symbol)
      .setTokenType(TokenType.FungibleCommon)
      .setSupplyType(TokenSupplyType.Infinite)
      .setInitialSupply(initialSupply)
      .setTreasuryAccountId(accountId)
      .setAdminKey(signer.getAccountKey())
      .setSupplyKey(signer.getAccountKey())
      .setMaxTransactionFee(new Hbar(50));

    await tokenCreateTx.freezeWithSigner(signer);
    const txResult = await tokenCreateTx.executeWithSigner(signer);
    
    if (txResult) {
      try {
        // Try to get the receipt to extract token ID
        const receipt = await txResult.getReceipt(hederaClient);
        if (receipt.tokenId) {
          // Return format: "tokenId:transactionId" so frontend can get both
          return `${receipt.tokenId.toString()}:${txResult.transactionId.toString()}`;
        }
      } catch (receiptError) {
        console.log("Could not get receipt immediately, returning transaction ID only");
      }
      return txResult.transactionId.toString();
    }
    
    return null;
  }

  async mintToken(tokenId: TokenId, amount: number): Promise<TransactionId | string | null> {
    const signer = this.getSigner();

    const tokenMintTx = new TokenMintTransaction()
      .setTokenId(tokenId)
      .setAmount(amount)
      .setMaxTransactionFee(new Hbar(20));

    await tokenMintTx.freezeWithSigner(signer);
    const txResult = await tokenMintTx.executeWithSigner(signer);
    return txResult ? txResult.transactionId.toString() : null;
  }

  async burnToken(tokenId: TokenId, amount: number): Promise<TransactionId | string | null> {
    const signer = this.getSigner();

    const tokenBurnTx = new TokenBurnTransaction()
      .setTokenId(tokenId)
      .setAmount(amount)
      .setMaxTransactionFee(new Hbar(20));

    await tokenBurnTx.freezeWithSigner(signer);
    const txResult = await tokenBurnTx.executeWithSigner(signer);
    return txResult ? txResult.transactionId.toString() : null;
  }

  async approveTokenAllowance(spenderAccountId: string, tokenId: string, amount: number): Promise<TransactionId | string | null> {
    try {
      const signer = this.getSigner();
      const ownerAccountId = this.getAccountId();

      // Use HTS TokenApprove transaction for native Hedera tokens
      const allowanceTx = new AccountAllowanceApproveTransaction()
        .approveTokenAllowance(tokenId, ownerAccountId, spenderAccountId, amount)
        .setMaxTransactionFee(new Hbar(20));

      await allowanceTx.freezeWithSigner(signer);
      const txResult = await allowanceTx.executeWithSigner(signer);
      return txResult ? txResult.transactionId.toString() : null;
    } catch (error: any) {
      console.error("WalletConnect approval error:", error);
      throw error;
    }
  }

  async createScheduledTokenTransfer(tokenId: string, toAccountId: string, amount: number): Promise<TransactionId | string | null> {
    try {
      const signer = this.getSigner();
      const fromAccountId = this.getAccountId();

      // Create a transfer transaction that will be scheduled
      const transferTx = new TransferTransaction()
        .addTokenTransfer(tokenId, fromAccountId, -amount)
        .addTokenTransfer(tokenId, toAccountId, amount)
        .setMaxTransactionFee(new Hbar(20));

      // Create scheduled transaction (user signs but doesn't pay execution fees)
      const scheduleTx = new ScheduleCreateTransaction()
        .setScheduledTransaction(transferTx)
        .setMaxTransactionFee(new Hbar(20));

      await scheduleTx.freezeWithSigner(signer);
      const txResult = await scheduleTx.executeWithSigner(signer);
      const receipt = await txResult.getReceipt(hederaClient);
      
      // Return the schedule ID
      return receipt.scheduleId?.toString() || null;
    } catch (error: any) {
      console.error("WalletConnect scheduled transaction error:", error);
      throw error;
    }
  }

  async createScheduledTokenAssociation(tokenId: string): Promise<{
    scheduleId: string;
    transactionId: string;
  }> {
    try {
      const signer = this.getSigner();
      const accountId = this.getAccountId();

      // Create a token association transaction that will be scheduled
      const associateTx = new TokenAssociateTransaction()
        .setAccountId(accountId)
        .setTokenIds([tokenId])
        .setMaxTransactionFee(new Hbar(20));

      // Create scheduled transaction (user signs but backend executes and pays fees)
      const scheduleTx = new ScheduleCreateTransaction()
        .setScheduledTransaction(associateTx)
        .setScheduleMemo(`Token association ${tokenId} for ${accountId}`)
        .setMaxTransactionFee(new Hbar(20));

      await scheduleTx.freezeWithSigner(signer);
      const txResult = await scheduleTx.executeWithSigner(signer);
      const receipt = await txResult.getReceipt(hederaClient);
      
      if (!receipt.scheduleId) {
        throw new Error("Failed to create scheduled association - no schedule ID received");
      }

      return {
        scheduleId: receipt.scheduleId.toString(),
        transactionId: txResult.transactionId.toString()
      };
    } catch (error: any) {
      console.error("WalletConnect scheduled token association error:", error);
      throw error;
    }
  }

  // Escrow Management - User pays with their own HBAR
  async createEscrowDeposit(freelancerAddress: AccountId, amount: number, jobId: string): Promise<{
    scheduleId: string;
    transactionId: string;
  }> {
    try {
      const signer = this.getSigner();
      const accountId = this.getAccountId();

      // Create a transfer transaction for escrow
      const transferTx = new TransferTransaction()
        .addHbarTransfer(accountId, new Hbar(-amount))
        .addHbarTransfer(freelancerAddress, new Hbar(amount))
        .setTransactionMemo(`Escrow ${jobId}`)
        .setMaxTransactionFee(new Hbar(5));

      // Create scheduled transaction for escrow
      const scheduleTx = new ScheduleCreateTransaction()
        .setScheduledTransaction(transferTx)
        .setScheduleMemo(`Escrow job ${jobId}`)
        .setMaxTransactionFee(new Hbar(10));

      await scheduleTx.freezeWithSigner(signer);
      const txResult = await scheduleTx.executeWithSigner(signer);
      const receipt = await txResult.getReceipt(hederaClient);
      
      if (!receipt.scheduleId) {
        throw new Error("Failed to create escrow - no schedule ID received");
      }

      return {
        scheduleId: receipt.scheduleId.toString(),
        transactionId: txResult.transactionId.toString()
      };
    } catch (error: any) {
      console.error("WalletConnect escrow creation error:", error);
      throw error;
    }
  }

  // Purpose: build contract execute transaction and send to wallet for signing and execution
  // Returns: Promise<TransactionId | null>
  async executeContractFunction(contractId: ContractId, functionName: string, functionParameters: ContractFunctionParameterBuilder, gasLimit: number) {
    const tx = new ContractExecuteTransaction()
      .setContractId(contractId)
      .setGas(gasLimit)
      .setFunction(functionName, functionParameters.buildHAPIParams());

    const signer = this.getSigner();
    await tx.freezeWithSigner(signer);
    const txResult = await tx.executeWithSigner(signer);

    // in order to read the contract call results, you will need to query the contract call's results form a mirror node using the transaction id
    // after getting the contract call results, use ethers and abi.decode to decode the call_result
    return txResult ? txResult.transactionId.toString() : null;
  }
  disconnect() {
    dappConnector.disconnectAll().then(() => {
      refreshEvent.emit("sync");
    });
  }
};
export const walletConnectWallet = new WalletConnectWallet();

// this component will sync the walletconnect state with the context
export const WalletConnectClient = () => {
  // use the HashpackContext to keep track of the hashpack account and connection
  const { setAccountId, setIsConnected } = useContext(WalletConnectContext);

  // sync the walletconnect state with the context
  const syncWithWalletConnectContext = useCallback(() => {
    const accountId = dappConnector.signers[0]?.getAccountId()?.toString();
    if (accountId) {
      setAccountId(accountId);
      setIsConnected(true);
    } else {
      setAccountId('');
      setIsConnected(false);
    }
  }, [setAccountId, setIsConnected]);

  useEffect(() => {
    // Sync after walletconnect finishes initializing
    refreshEvent.addListener("sync", syncWithWalletConnectContext);

    initializeWalletConnect().then(() => {
      syncWithWalletConnectContext();
    }).catch((error) => {
      // Silently handle initialization errors (already logged in initializeWalletConnect)
      console.warn("WalletConnect initialization failed:", error.message);
    });

    // Handle unhandled WalletConnect errors globally
    const handleWalletConnectError = (event: PromiseRejectionEvent) => {
      if (event.reason?.message?.includes("pairing") || 
          event.reason?.message?.includes("Record was recently deleted")) {
        console.warn("Detected WalletConnect pairing error, clearing data...");
        Object.keys(localStorage).forEach(key => {
          if (key.startsWith('wc@2') || key.startsWith('walletconnect')) {
            localStorage.removeItem(key);
          }
        });
        event.preventDefault();
      }
    };
    
    window.addEventListener('unhandledrejection', handleWalletConnectError);

    return () => {
      refreshEvent.removeListener("sync", syncWithWalletConnectContext);
      window.removeEventListener('unhandledrejection', handleWalletConnectError);
    }
  }, [syncWithWalletConnectContext]);
  return null;
};