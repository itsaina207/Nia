import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useWalletInterface } from "../services/wallets/useWalletInterface";
import { useToast } from "@/hooks/use-toast";
import { TokenId } from "@hashgraph/sdk";
import { Coins, Plus, Minus, ExternalLink, Eye } from "lucide-react";

export default function TokenManagement() {
  const { walletInterface, accountId } = useWalletInterface();
  const { toast } = useToast();
  
  // Token state
  const [tokenId, setTokenId] = useState("");
  const [tokenSupply, setTokenSupply] = useState("0");
  const [isCreated, setIsCreated] = useState(false);
  
  // Form states
  const [initialSupply, setInitialSupply] = useState(1000000);
  const [mintAmount, setMintAmount] = useState(1000);
  const [burnAmount, setBurnAmount] = useState(1000);
  
  // Loading states
  const [isCreating, setIsCreating] = useState(false);
  const [isMinting, setIsMinting] = useState(false);
  const [isBurning, setIsBurning] = useState(false);

  const createMGAToken = async () => {
    if (!walletInterface || !accountId) {
      toast({
        title: "Wallet Not Connected",
        description: "Please connect your wallet first",
        variant: "destructive",
      });
      return;
    }

    setIsCreating(true);
    try {
      toast({
        title: "Token Creation Started",
        description: "Creating MGA stablecoin token...",
      });
      
      const result = await walletInterface.createToken("MGA Stablecoin", "MGA", initialSupply);
      
      if (result) {
        // Check if result contains token ID (format: "tokenId:transactionId")
        if (typeof result === 'string' && result.includes(':')) {
          const [newTokenId, transactionId] = result.split(':');
          setTokenId(newTokenId);
          setTokenSupply(initialSupply.toString());
          setIsCreated(true);
          
          toast({
            title: "MGA Token Created!",
            description: `Token ID: ${newTokenId}. Transaction: ${transactionId}`,
          });
        } else {
          // Only transaction ID returned, need to get token ID from mirror node
          const transactionId = result.toString();
          
          toast({
            title: "Token Creation In Progress",
            description: `Transaction submitted: ${transactionId}. Waiting for confirmation...`,
          });
          
          // Wait for transaction to be processed
          await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
          
          try {
            // Try to get token ID from Hedera mirror node
            const response = await fetch(`https://testnet.mirrornode.hedera.com/api/v1/transactions/${transactionId}`);
            if (response.ok) {
              const txData = await response.json();
              if (txData.transactions && txData.transactions[0] && txData.transactions[0].entity_id) {
                const newTokenId = txData.transactions[0].entity_id;
                setTokenId(newTokenId);
                setTokenSupply(initialSupply.toString());
                setIsCreated(true);
                
                toast({
                  title: "MGA Token Created!",
                  description: `Token ID: ${newTokenId}. Transaction: ${transactionId}`,
                });
              } else {
                throw new Error("Token ID not found in transaction data");
              }
            } else {
              throw new Error("Failed to fetch transaction data");
            }
          } catch (mirrorError) {
            console.error("Mirror node error:", mirrorError);
            toast({
              title: "Token Created - ID Pending",
              description: `Transaction completed: ${transactionId}. Check HashScan for token ID.`,
            });
          }
        }
      } else {
        throw new Error("Transaction failed or was cancelled");
      }
    } catch (error: any) {
      toast({
        title: "Token Creation Failed",
        description: error.message || "Failed to create token",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const mintTokens = async () => {
    if (!walletInterface || !tokenId) return;

    setIsMinting(true);
    try {
      toast({
        title: "Minting Tokens",
        description: `Minting ${mintAmount} MGA tokens...`,
      });
      
      const txId = await walletInterface.mintToken(TokenId.fromString(tokenId), mintAmount);
      
      if (txId) {
        const newSupply = parseInt(tokenSupply) + mintAmount;
        setTokenSupply(newSupply.toString());
        
        toast({
          title: "Tokens Minted Successfully!",
          description: `Added ${mintAmount} MGA to supply. Transaction ID: ${txId}`,
        });
      } else {
        throw new Error("Transaction failed or was cancelled");
      }
    } catch (error: any) {
      toast({
        title: "Minting Failed",
        description: error.message || "Failed to mint tokens",
        variant: "destructive",
      });
    } finally {
      setIsMinting(false);
    }
  };

  const burnTokens = async () => {
    if (!walletInterface || !tokenId) return;
    
    if (burnAmount > parseInt(tokenSupply)) {
      toast({
        title: "Invalid Amount",
        description: "Cannot burn more tokens than current supply",
        variant: "destructive",
      });
      return;
    }

    setIsBurning(true);
    try {
      toast({
        title: "Burning Tokens",
        description: `Burning ${burnAmount} MGA tokens...`,
      });
      
      const txId = await walletInterface.burnToken(TokenId.fromString(tokenId), burnAmount);
      
      if (txId) {
        const newSupply = parseInt(tokenSupply) - burnAmount;
        setTokenSupply(newSupply.toString());
        
        toast({
          title: "Tokens Burned Successfully!",
          description: `Removed ${burnAmount} MGA from supply. Transaction ID: ${txId}`,
        });
      } else {
        throw new Error("Transaction failed or was cancelled");
      }
    } catch (error: any) {
      toast({
        title: "Burning Failed",
        description: error.message || "Failed to burn tokens",
        variant: "destructive",
      });
    } finally {
      setIsBurning(false);
    }
  };

  const openInExplorer = () => {
    if (tokenId) {
      window.open(`https://hashscan.io/testnet/token/${tokenId}`, '_blank');
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col items-center space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center gap-2">
            <Coins className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-bold">MGA Stablecoin Management</h1>
          </div>
          <p className="text-muted-foreground max-w-2xl">
            Create and manage your MGA stablecoin on Hedera testnet. Control the token supply and monitor changes on the explorer.
          </p>
        </div>

        {/* Wallet Connection Check */}
        {!accountId && (
          <Card className="w-full max-w-md">
            <CardContent className="pt-6">
              <div className="text-center space-y-4">
                <h3 className="text-lg font-semibold">Wallet Required</h3>
                <p className="text-muted-foreground">
                  Please connect your wallet to manage MGA tokens
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Token Status */}
        {accountId && (
          <Card className="w-full max-w-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Coins className="w-5 h-5" />
                MGA Token Status
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {isCreated ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Token ID:</span>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" data-testid="text-token-id">{tokenId}</Badge>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={openInExplorer}
                        data-testid="button-explorer"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Current Supply:</span>
                    <Badge variant="secondary" data-testid="text-supply">
                      {parseInt(tokenSupply).toLocaleString()} MGA
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Owner:</span>
                    <Badge variant="outline" data-testid="text-owner">{accountId}</Badge>
                  </div>
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-muted-foreground">No MGA token created yet</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Token Creation */}
        {accountId && !isCreated && (
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Create MGA Stablecoin</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="initial-supply">Initial Supply</Label>
                <Input
                  id="initial-supply"
                  type="number"
                  value={initialSupply}
                  onChange={(e) => setInitialSupply(parseInt(e.target.value) || 0)}
                  min="1"
                  data-testid="input-initial-supply"
                />
              </div>
              <Button
                onClick={createMGAToken}
                disabled={isCreating}
                className="w-full"
                data-testid="button-create-token"
              >
                {isCreating ? "Creating..." : "Create MGA Token"}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Supply Management */}
        {accountId && isCreated && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-4xl">
            {/* Mint Tokens */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="w-5 h-5 text-green-600" />
                  Mint Tokens
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="mint-amount">Amount to Mint</Label>
                  <Input
                    id="mint-amount"
                    type="number"
                    value={mintAmount}
                    onChange={(e) => setMintAmount(parseInt(e.target.value) || 0)}
                    min="1"
                    data-testid="input-mint-amount"
                  />
                </div>
                <Button
                  onClick={mintTokens}
                  disabled={isMinting}
                  className="w-full"
                  data-testid="button-mint"
                >
                  {isMinting ? "Minting..." : "Mint Tokens"}
                </Button>
              </CardContent>
            </Card>

            {/* Burn Tokens */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Minus className="w-5 h-5 text-red-600" />
                  Burn Tokens
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="burn-amount">Amount to Burn</Label>
                  <Input
                    id="burn-amount"
                    type="number"
                    value={burnAmount}
                    onChange={(e) => setBurnAmount(parseInt(e.target.value) || 0)}
                    min="1"
                    max={parseInt(tokenSupply)}
                    data-testid="input-burn-amount"
                  />
                </div>
                <Button
                  onClick={burnTokens}
                  disabled={isBurning}
                  variant="destructive"
                  className="w-full"
                  data-testid="button-burn"
                >
                  {isBurning ? "Burning..." : "Burn Tokens"}
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Explorer Link */}
        {isCreated && (
          <Card className="w-full max-w-md">
            <CardContent className="pt-6">
              <div className="text-center space-y-4">
                <h3 className="text-lg font-semibold flex items-center justify-center gap-2">
                  <Eye className="w-5 h-5" />
                  View on Explorer
                </h3>
                <p className="text-muted-foreground text-sm">
                  Monitor your MGA token on Hedera testnet explorer
                </p>
                <Button
                  onClick={openInExplorer}
                  variant="outline"
                  className="w-full"
                  data-testid="button-view-explorer"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Open in HashScan
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}