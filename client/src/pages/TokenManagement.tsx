import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Coins, Plus, Minus, ExternalLink, Eye } from "lucide-react";

export default function TokenManagement() {
  const { toast } = useToast();
  
  // Token state - locked to specific MGA token
  const [tokenId] = useState("0.0.6887879"); // MGA token ID
  const [tokenSupply, setTokenSupply] = useState("998000"); // Current supply after mint/burn operations
  const [isCreated] = useState(true); // Token already exists
  
  // Form states
  const [mintAmount, setMintAmount] = useState(1000);
  const [burnAmount, setBurnAmount] = useState(1000);
  
  // Loading states
  const [isMinting, setIsMinting] = useState(false);
  const [isBurning, setIsBurning] = useState(false);


  const mintTokens = async () => {
    if (!tokenId) return;

    setIsMinting(true);
    try {
      toast({
        title: "Minting Tokens",
        description: `Minting ${mintAmount} MGA tokens via Hedera SDK...`,
      });
      
      const response = await fetch("/api/tokens/mint", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tokenId: tokenId,
          amount: mintAmount
        })
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to mint tokens");
      }
      
      const result = await response.json();
      
      if (result && result.success) {
        const newSupply = parseInt(tokenSupply) + mintAmount;
        setTokenSupply(newSupply.toString());
        
        toast({
          title: "Tokens Minted Successfully!",
          description: `Added ${mintAmount} MGA to supply. Transaction ID: ${result.transactionId}`,
        });
      } else {
        throw new Error("Token minting failed");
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
    if (!tokenId) return;
    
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
        description: `Burning ${burnAmount} MGA tokens via Hedera SDK...`,
      });
      
      const response = await fetch("/api/tokens/burn", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tokenId: tokenId,
          amount: burnAmount
        })
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to burn tokens");
      }
      
      const result = await response.json();
      
      if (result && result.success) {
        const newSupply = parseInt(tokenSupply) - burnAmount;
        setTokenSupply(newSupply.toString());
        
        toast({
          title: "Tokens Burned Successfully!",
          description: `Removed ${burnAmount} MGA from supply. Transaction ID: ${result.transactionId}`,
        });
      } else {
        throw new Error("Token burning failed");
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
        </div>


        {/* Token Status */}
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
                  <span className="font-medium">SDK Account:</span>
                  <Badge variant="outline" data-testid="text-owner">Hedera SDK</Badge>
                </div>
              </div>
            ) : (
              <div className="text-center py-4">
                <p className="text-muted-foreground">No MGA token created yet</p>
              </div>
            )}
          </CardContent>
        </Card>


        {/* Supply Management */}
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
      </div>
    </div>
  );
}