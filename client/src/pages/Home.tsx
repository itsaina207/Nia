import { AccountId } from "@hashgraph/sdk";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useWalletInterface } from "../services/wallets/useWalletInterface";
import { parseRecipient } from "../utils/hedera";
import { Send } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

export default function Home() {
  const { walletInterface, accountId } = useWalletInterface();
  const [toAccountId, setToAccountId] = useState("");
  const [amount, setAmount] = useState(1.0);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleTransfer = async () => {
    if (!walletInterface || !toAccountId) return;
    
    setIsLoading(true);
    try {
      const recipientAccountId = parseRecipient(toAccountId);
      const txId = await walletInterface.transferHBAR(recipientAccountId, amount);
      if (txId) {
        toast({
          title: "Transfer Successful",
          description: `Successfully transferred ${amount} HBAR. Transaction ID: ${txId}`,
        });
        // Clear form
        setToAccountId("");
        setAmount(1.0);
      } else {
        toast({
          title: "Transfer Failed",
          description: "Transaction was cancelled or failed",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      toast({
        title: "Transfer Error",
        description: error.message || "An error occurred during transfer",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col items-center space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold text-foreground">
            Let's build a dApp on Hedera
          </h1>
          <p className="text-muted-foreground text-lg">
            Connect your wallet to start transferring HBAR
          </p>
        </div>

        {accountId && walletInterface ? (
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="w-5 h-5" />
                Transfer HBAR
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="amount">Amount (HBAR)</Label>
                <Input
                  id="amount"
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(parseFloat(e.target.value) || 1.0)}
                  min="0.00000001"
                  step="0.00000001"
                  data-testid="input-amount"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="recipient">Recipient Account ID or EVM Address</Label>
                <Input
                  id="recipient"
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  placeholder="0.0.123456 or 0x..."
                  data-testid="input-recipient"
                />
              </div>

              <Button
                onClick={handleTransfer}
                disabled={!toAccountId || isLoading}
                className="w-full"
                data-testid="button-transfer"
              >
                {isLoading ? "Transferring..." : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    Transfer {amount} HBAR
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card className="w-full max-w-md">
            <CardContent className="pt-6">
              <div className="text-center space-y-4">
                <p className="text-muted-foreground">
                  Please connect your wallet to start using the dApp
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}