import { ContractId, AccountId, TokenId, TransactionId } from "@hashgraph/sdk";
import { ethers } from "ethers";
import { useContext, useEffect } from "react";
import { appConfig } from "../../../config";
import { MetamaskContext } from "../../../contexts/MetamaskContext";
import { ContractFunctionParameterBuilder } from "../contractFunctionParameterBuilder";
import { WalletInterface } from "../walletInterface";

const currentNetworkConfig = appConfig.networks.testnet;

export const switchToHederaNetwork = async (ethereum: any) => {
  try {
    await ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: currentNetworkConfig.chainId }] // chainId must be in hexadecimal numbers
    });
  } catch (error: any) {
    if (error.code === 4902) {
      // Chain not added to MetaMask yet, try to add it
      try {
        await ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainName: `Hedera (${currentNetworkConfig.network})`,
              chainId: currentNetworkConfig.chainId,
              nativeCurrency: {
                name: 'HBAR',
                symbol: 'HBAR',
                decimals: 18
              },
              rpcUrls: [currentNetworkConfig.jsonRpcUrl]
            },
          ],
        });
      } catch (addError: any) {
        console.error("Failed to add Hedera network:", addError);
        if (addError.code === 4001) {
          throw new Error("Please add the Hedera network to MetaMask to continue.");
        }
        throw new Error(`Failed to add Hedera network: ${addError.message || "Unknown error"}`);
      }
    } else if (error.code === 4001) {
      // User rejected the network switch
      throw new Error("Please switch to Hedera testnet in MetaMask to continue.");
    } else {
      console.error("Network switch error:", error);
      throw new Error(`Failed to switch to Hedera network: ${error.message || "Unknown error"}`);
    }
  }
}

const { ethereum } = window as any;
const getProvider = () => {
  if (!ethereum) {
    throw new Error("Metamask is not installed! Go install the extension!");
  }

  return new ethers.providers.Web3Provider(ethereum);
}

// returns a list of accounts
// otherwise empty array
export const connectToMetamask = async () => {
  try {
    console.log("🚀 Starting MetaMask connection...");
    
    // Check if MetaMask is installed
    if (!ethereum) {
      console.log("❌ MetaMask not found");
      throw new Error("MetaMask is not installed. Please install MetaMask from https://metamask.io");
    }

    console.log("✅ MetaMask found, creating provider...");
    const provider = getProvider();

    // keep track of accounts returned
    let accounts: string[] = []

    try {
      console.log("🔄 Requesting account access...");
      
      // Check if already connected first
      const existingAccounts = await provider.send("eth_accounts", []);
      if (existingAccounts.length > 0) {
        console.log("✅ Already connected, using existing accounts:", existingAccounts.length);
        accounts = existingAccounts;
      } else {
        // Add timeout to prevent hanging
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error("Connection timeout - MetaMask took too long to respond")), 15000)
        );
        
        const accountsPromise = provider.send("eth_requestAccounts", []);
        accounts = await Promise.race([accountsPromise, timeoutPromise]) as string[];
      }
      console.log("✅ Accounts received:", accounts.length);
      
      console.log("🔄 Switching to Hedera network...");
      await switchToHederaNetwork(ethereum);
      console.log("✅ Network switch completed");
    } catch (error: any) {
      console.log("❌ Connection error:", error);
      if (error.code === 4001) {
        // EIP-1193 userRejectedRequest error
        throw new Error("User rejected the connection request. Please try again and approve the connection.");
      } else if (error.code === -32002) {
        throw new Error("MetaMask is already processing a connection request. Please check MetaMask.");
      } else if (error.code === -32603) {
        throw new Error("MetaMask internal error. Please unlock your wallet, close any pending MetaMask popups, and try again.");
      } else if (error.message && error.message.includes("timeout")) {
        throw new Error("Connection timeout. MetaMask didn't respond. Please unlock MetaMask, close any pending popups, and try again.");
      } else {
        console.error("MetaMask connection error:", error);
        throw new Error(`Failed to connect to MetaMask: ${error.message || "Unknown error"}`);
      }
    }

    console.log("🎉 MetaMask connection successful!");
    return accounts;
  } catch (error: any) {
    console.error("ConnectToMetamask error:", error);
    throw error; // Re-throw to be handled by the calling component
  }
}

class MetaMaskWallet implements WalletInterface {
  private convertAccountIdToSolidityAddress(accountId: AccountId): string {
    const accountIdString = accountId.evmAddress !== null
      ? accountId.evmAddress.toString()
      : accountId.toSolidityAddress();

    return `0x${accountIdString}`;
  }

  // Token Management - Not supported in MetaMask (Hedera tokens require native SDK)
  async createToken(name: string, symbol: string, initialSupply: number): Promise<TransactionId | string | null> {
    throw new Error("Token creation is not supported with MetaMask. Please use WalletConnect.");
  }

  async mintToken(tokenId: TokenId, amount: number): Promise<TransactionId | string | null> {
    throw new Error("Token minting is not supported with MetaMask. Please use WalletConnect.");
  }

  async burnToken(tokenId: TokenId, amount: number): Promise<TransactionId | string | null> {
    throw new Error("Token burning is not supported with MetaMask. Please use WalletConnect.");
  }

  // Purpose: Transfer HBAR
  // Returns: Promise<string>
  // Note: Use JSON RPC Relay to search by transaction hash
  async transferHBAR(toAddress: AccountId, amount: number) {
    const provider = getProvider();
    const signer = await provider.getSigner();
    // build the transaction
    const tx = await signer.populateTransaction({
      to: this.convertAccountIdToSolidityAddress(toAddress),
      value: ethers.utils.parseEther(amount.toString()),
    });
    try {
      // send the transaction
      const { hash } = await signer.sendTransaction(tx);
      await provider.waitForTransaction(hash);

      return hash;
    } catch (error: any) {
      console.warn(error.message ? error.message : error);
      return null;
    }
  }

  async transferFungibleToken(toAddress: AccountId, tokenId: TokenId, amount: number) {
    const hash = await this.executeContractFunction(
      ContractId.fromString(tokenId.toString()),
      'transfer',
      new ContractFunctionParameterBuilder()
        .addParam({
          type: "address",
          name: "recipient",
          value: this.convertAccountIdToSolidityAddress(toAddress)
        })
        .addParam({
          type: "uint256",
          name: "amount",
          value: amount
        }),
      appConfig.constants.METAMASK_GAS_LIMIT_TRANSFER_FT
    );

    return hash;
  }

  async transferNonFungibleToken(toAddress: AccountId, tokenId: TokenId, serialNumber: number) {
    const provider = getProvider();
    const addresses = await provider.listAccounts();
    const hash = await this.executeContractFunction(
      ContractId.fromString(tokenId.toString()),
      'transferFrom',
      new ContractFunctionParameterBuilder()
        .addParam({
          type: "address",
          name: "from",
          value: addresses[0]
        })
        .addParam({
          type: "address",
          name: "to",
          value: this.convertAccountIdToSolidityAddress(toAddress)
        })
        .addParam({
          type: "uint256",
          name: "nftId",
          value: serialNumber
        }),
      appConfig.constants.METAMASK_GAS_LIMIT_TRANSFER_NFT
    );

    return hash;
  }

  async associateToken(tokenId: TokenId) {
    // send the transaction
    // convert tokenId to contract id
    const hash = await this.executeContractFunction(
      ContractId.fromString(tokenId.toString()),
      'associate',
      new ContractFunctionParameterBuilder(),
      appConfig.constants.METAMASK_GAS_LIMIT_ASSOCIATE
    );

    return hash;
  }

  // Purpose: build contract execute transaction and send to hashconnect for signing and execution
  // Returns: Promise<TransactionId | null>
  async executeContractFunction(contractId: ContractId, functionName: string, functionParameters: ContractFunctionParameterBuilder, gasLimit: number) {
    const provider = getProvider();
    const signer = await provider.getSigner();
    const abi = [
      `function ${functionName}(${functionParameters.buildAbiFunctionParams()})`
    ];

    // create contract instance for the contract id
    // to call the function, use contract[functionName](...functionParameters, ethersOverrides)
    const contract = new ethers.Contract(`0x${contractId.toSolidityAddress()}`, abi, signer);
    try {
      const txResult = await contract[functionName](
        ...functionParameters.buildEthersParams(),
        {
          gasLimit: gasLimit === -1 ? undefined : gasLimit
        }
      );
      return txResult.hash;
    } catch (error: any) {
      console.warn(error.message ? error.message : error);
      return null;
    }
  }

  async approveTokenAllowance(spenderAccountId: string, tokenId: string, amount: number) {
    try {
      const provider = getProvider();
      
      // Configure provider to avoid ENS resolution errors on Hedera
      if (provider.resolveName) {
        provider.resolveName = async (name: string) => null;
      }
      
      // For Hedera HTS tokens, convert account ID to proper format
      const spenderAddress = spenderAccountId.startsWith('0x') 
        ? spenderAccountId 
        : `0x${AccountId.fromString(spenderAccountId).toSolidityAddress()}`;
      
      // Use ERC-20 approve function for HTS tokens via HSCS
      const hash = await this.executeContractFunction(
        ContractId.fromString(tokenId),
        'approve',
        new ContractFunctionParameterBuilder()
          .addParam({
            type: "address",
            name: "spender",
            value: spenderAddress
          })
          .addParam({
            type: "uint256",
            name: "amount",
            value: amount
          }),
        appConfig.constants.METAMASK_GAS_LIMIT_TRANSFER_FT
      );

      return hash;
    } catch (error: any) {
      console.error("MetaMask approval error:", error);
      throw new Error("Impossible d'approuver via MetaMask. Les tokens HTS natifs nécessitent WalletConnect.");
    }
  }

  async createScheduledTokenTransfer(tokenId: string, toAccountId: string, amount: number): Promise<TransactionId | string | null> {
    // MetaMask cannot create native HTS scheduled transactions
    throw new Error("Les transactions programmées HTS natives nécessitent WalletConnect. Utilisez WalletConnect pour cette fonctionnalité.");
  }

  async createScheduledTokenAssociation(tokenId: string): Promise<{
    scheduleId: string;
    transactionId: string;
  }> {
    // MetaMask cannot create native HTS scheduled transactions
    throw new Error("L'association programmée de tokens HTS nécessite WalletConnect. Utilisez WalletConnect pour cette fonctionnalité.");
  }

  async createEscrowDeposit(freelancerAddress: AccountId, amount: number, jobId: string): Promise<{
    scheduleId: string;
    transactionId: string;
  }> {
    // MetaMask cannot create native HTS scheduled transactions for escrow
    throw new Error("Les escrows programmés HTS natifs nécessitent WalletConnect. Utilisez WalletConnect pour cette fonctionnalité.");
  }

  async disconnect() {
    try {
      const { ethereum } = window as any;
      if (ethereum) {
        // Révoquer les permissions sur MetaMask
        await ethereum.request({
          method: "wallet_revokePermissions",
          params: [
            {
              eth_accounts: {}
            }
          ]
        });
        console.log("Permissions révoquées, utilisateur déconnecté.");
      }
    } catch (error: any) {
      console.error("Erreur lors de la déconnexion :", error);
      // Fallback: afficher le message si wallet_revokePermissions n'est pas supporté
      if (error.code === -32601) {
        alert("Please disconnect using the Metamask extension.");
      }
    }
  }
};

export const metamaskWallet = new MetaMaskWallet();

export const MetaMaskClient = () => {
  const { setMetamaskAccountAddress } = useContext(MetamaskContext);
  useEffect(() => {
    // set the account address if already connected
    try {
      const provider = getProvider();
      provider.listAccounts().then((signers) => {
        if (signers.length !== 0) {
          setMetamaskAccountAddress(signers[0]);
        } else {
          setMetamaskAccountAddress("");
        }
      });

      // listen for account changes and update the account address
      ethereum.on("accountsChanged", (accounts: string[]) => {
        if (accounts.length !== 0) {
          setMetamaskAccountAddress(accounts[0]);
        } else {
          setMetamaskAccountAddress("");
        }
      });

      // cleanup by removing listeners
      return () => {
        ethereum.removeAllListeners("accountsChanged");
      }
    } catch (error: any) {
      console.error(error.message ? error.message : error);
    }
  }, [setMetamaskAccountAddress]);

  return null;
}