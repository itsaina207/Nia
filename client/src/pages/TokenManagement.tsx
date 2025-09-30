import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Coins, Plus, Minus, ExternalLink, Eye, RefreshCw, History } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// Types for token operations
interface TokenOperation {
  id: string;
  tokenId: string;
  operation: "mint" | "burn";
  amount: number;
  transactionId: string;
  supplyBefore: number | null;
  supplyAfter: number | null;
  createdAt: string;
}

// Types for withdrawal requests
interface WithdrawalRequest {
  id: string;
  walletAddress: string;
  phoneNumber: string;
  mgaAmount: string;
  transactionId: string;
  status: "pending" | "completed";
  createdAt: string;
  completedAt: string | null;
}

export default function TokenManagement() {
  const { toast } = useToast();
  
  // Token state - locked to specific MGA token
  const [tokenId] = useState("0.0.6887879"); // MGA token ID
  const [tokenSupply, setTokenSupply] = useState("0"); // Will be loaded from API
  const [isCreated] = useState(true); // Token already exists
  const [isLoadingSupply, setIsLoadingSupply] = useState(true);
  
  // Treasury state
  const [treasuryAccount, setTreasuryAccount] = useState("");
  const [treasuryBalance, setTreasuryBalance] = useState("0");
  const [treasuryMgaBalance, setTreasuryMgaBalance] = useState("0");
  const [isLoadingTreasury, setIsLoadingTreasury] = useState(true);
  
  // Form states
  const [mintAmount, setMintAmount] = useState(1000);
  const [burnAmount, setBurnAmount] = useState(1000);
  
  // Loading states
  const [isMinting, setIsMinting] = useState(false);
  const [isBurning, setIsBurning] = useState(false);
  
  // Operations history state
  const [operations, setOperations] = useState<TokenOperation[]>([]);
  const [isLoadingOperations, setIsLoadingOperations] = useState(true);
  
  // Withdrawal requests state
  const [withdrawalRequests, setWithdrawalRequests] = useState<WithdrawalRequest[]>([]);
  const [isLoadingWithdrawals, setIsLoadingWithdrawals] = useState(true);
  const [completingWithdrawal, setCompletingWithdrawal] = useState<string | null>(null);

  // Function to get real token supply from Hedera API
  const fetchTokenSupply = async () => {
    setIsLoadingSupply(true);
    try {
      const response = await fetch(`/api/tokens/${tokenId}/info`);
      if (!response.ok) {
        throw new Error("Failed to fetch token info");
      }
      const result = await response.json();
      
      if (result.success && result.tokenInfo) {
        setTokenSupply(result.tokenInfo.totalSupply.toString());
      } else {
        setTokenSupply("0");
      }
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: "Impossible de récupérer le supply réel",
        variant: "destructive",
      });
    } finally {
      setIsLoadingSupply(false);
    }
  };

  // Function to get treasury account info
  const fetchTreasuryInfo = async () => {
    setIsLoadingTreasury(true);
    try {
      const response = await fetch("/api/treasury/info");
      if (!response.ok) {
        throw new Error("Failed to fetch treasury info");
      }
      const result = await response.json();
      
      if (result.success) {
        setTreasuryAccount(result.treasuryAccount);
        setTreasuryBalance(result.hbarBalance);
        setTreasuryMgaBalance(result.mgaBalance || "0");
      }
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: "Impossible de récupérer les infos du treasury",
        variant: "destructive",
      });
    } finally {
      setIsLoadingTreasury(false);
    }
  };

  // Function to fetch token operations history
  const fetchTokenOperations = async () => {
    setIsLoadingOperations(true);
    try {
      const response = await fetch(`/api/token-operations?tokenId=${tokenId}`);
      if (!response.ok) {
        throw new Error("Failed to fetch token operations");
      }
      const result = await response.json();
      
      if (result.success) {
        setOperations(result.operations);
      }
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: "Impossible de récupérer l'historique des opérations",
        variant: "destructive",
      });
    } finally {
      setIsLoadingOperations(false);
    }
  };

  // Function to fetch withdrawal requests
  const fetchWithdrawalRequests = async () => {
    setIsLoadingWithdrawals(true);
    try {
      const response = await fetch("/api/withdrawal-requests");
      if (!response.ok) {
        throw new Error("Failed to fetch withdrawal requests");
      }
      const requests = await response.json();
      setWithdrawalRequests(requests);
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: "Impossible de récupérer les demandes de retrait",
        variant: "destructive",
      });
    } finally {
      setIsLoadingWithdrawals(false);
    }
  };

  // Function to complete a withdrawal request
  const completeWithdrawal = async (id: string) => {
    setCompletingWithdrawal(id);
    try {
      const response = await fetch(`/api/withdrawal-requests/${id}/complete`, {
        method: "PATCH",
      });

      if (!response.ok) {
        throw new Error("Failed to complete withdrawal request");
      }

      toast({
        title: "Retrait Complété",
        description: "La demande de retrait a été marquée comme complétée",
      });

      await fetchWithdrawalRequests();
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de compléter la demande de retrait",
        variant: "destructive",
      });
    } finally {
      setCompletingWithdrawal(null);
    }
  };

  // Load supply, treasury info, operations and withdrawals on component mount
  useEffect(() => {
    fetchTokenSupply();
    fetchTreasuryInfo();
    fetchTokenOperations();
    fetchWithdrawalRequests();
  }, []);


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
        // Refresh supply and operations history from API
        await fetchTokenSupply();
        await fetchTokenOperations();
        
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
        // Refresh supply and operations history from API  
        await fetchTokenSupply();
        await fetchTokenOperations();
        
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
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Coins className="w-5 h-5" />
                MGA Token Status
              </div>
              <Button
                size="icon"
                variant="ghost"
                onClick={fetchTokenSupply}
                disabled={isLoadingSupply}
                data-testid="button-refresh-supply"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingSupply ? 'animate-spin' : ''}`} />
              </Button>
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
                  {isLoadingSupply ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                  ) : (
                    <Badge variant="secondary" data-testid="text-supply">
                      {parseInt(tokenSupply).toLocaleString()} MGA
                    </Badge>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-medium">SDK Account:</span>
                  <Badge variant="outline" data-testid="text-owner">Hedera SDK</Badge>
                </div>
                <div className="flex items-center justify-between border-t pt-4 mt-4">
                  <span className="font-medium">Treasury Account:</span>
                  {isLoadingTreasury ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                  ) : (
                    <Badge variant="outline" data-testid="text-treasury-account">{treasuryAccount}</Badge>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-medium">Treasury HBAR:</span>
                  {isLoadingTreasury ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                  ) : (
                    <Badge variant="secondary" data-testid="text-treasury-balance">
                      {treasuryBalance}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-medium">Treasury MGA:</span>
                  {isLoadingTreasury ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                  ) : (
                    <Badge variant="secondary" data-testid="text-treasury-mga-balance">
                      {parseInt(treasuryMgaBalance).toLocaleString()} MGA
                    </Badge>
                  )}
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

        {/* Withdrawal Requests */}
        <Card className="w-full max-w-6xl">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ExternalLink className="w-5 h-5" />
                Demandes de Retrait
              </div>
              <Button
                size="icon"
                variant="ghost"
                onClick={fetchWithdrawalRequests}
                disabled={isLoadingWithdrawals}
                data-testid="button-refresh-withdrawals"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingWithdrawals ? 'animate-spin' : ''}`} />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingWithdrawals ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : withdrawalRequests.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                Aucune demande de retrait
              </div>
            ) : (
              <Table data-testid="table-withdrawals">
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Wallet</TableHead>
                    <TableHead>Téléphone</TableHead>
                    <TableHead>Montant</TableHead>
                    <TableHead>Transaction ID</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {withdrawalRequests.map((request) => (
                    <TableRow key={request.id} data-testid={`row-withdrawal-${request.id}`}>
                      <TableCell data-testid={`text-date-${request.id}`}>
                        {new Date(request.createdAt).toLocaleString('fr-FR')}
                      </TableCell>
                      <TableCell data-testid={`text-wallet-${request.id}`}>
                        <code className="text-xs bg-muted px-2 py-1 rounded">
                          {request.walletAddress}
                        </code>
                      </TableCell>
                      <TableCell data-testid={`text-phone-${request.id}`}>
                        {request.phoneNumber}
                      </TableCell>
                      <TableCell data-testid={`text-amount-${request.id}`}>
                        {parseFloat(request.mgaAmount).toLocaleString()} MGA
                      </TableCell>
                      <TableCell data-testid={`text-transaction-${request.id}`}>
                        <div className="flex items-center gap-2">
                          <code className="text-xs bg-muted px-2 py-1 rounded">
                            {request.transactionId.substring(0, 10)}...
                          </code>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => window.open(`https://hashscan.io/testnet/transaction/${request.transactionId}`, '_blank')}
                            data-testid={`button-explorer-${request.id}`}
                          >
                            <ExternalLink className="w-3 h-3" />
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell data-testid={`text-status-${request.id}`}>
                        <Badge 
                          variant={request.status === 'completed' ? 'default' : 'secondary'}
                        >
                          {request.status === 'completed' ? 'Complété' : 'En attente'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {request.status === 'pending' && (
                          <Button
                            size="sm"
                            onClick={() => completeWithdrawal(request.id)}
                            disabled={completingWithdrawal === request.id}
                            data-testid={`button-complete-${request.id}`}
                          >
                            {completingWithdrawal === request.id ? (
                              <RefreshCw className="w-3 h-3 animate-spin" />
                            ) : (
                              "Compléter"
                            )}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Operations History */}
        <Card className="w-full max-w-6xl">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5" />
                Historique des Opérations
              </div>
              <Button
                size="icon"
                variant="ghost"
                onClick={fetchTokenOperations}
                disabled={isLoadingOperations}
                data-testid="button-refresh-operations"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingOperations ? 'animate-spin' : ''}`} />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingOperations ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : operations.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                Aucune opération trouvée pour ce token
              </div>
            ) : (
              <Table data-testid="table-operations">
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Opération</TableHead>
                    <TableHead>Montant</TableHead>
                    <TableHead>Supply Avant</TableHead>
                    <TableHead>Supply Après</TableHead>
                    <TableHead>Transaction ID</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {operations.map((operation) => (
                    <TableRow key={operation.id} data-testid={`row-operation-${operation.id}`}>
                      <TableCell data-testid={`text-date-${operation.id}`}>
                        {new Date(operation.createdAt).toLocaleString('fr-FR')}
                      </TableCell>
                      <TableCell data-testid={`text-operation-${operation.id}`}>
                        <Badge 
                          variant={operation.operation === 'mint' ? 'default' : 'destructive'}
                          className="flex items-center gap-1 w-fit"
                        >
                          {operation.operation === 'mint' ? (
                            <Plus className="w-3 h-3" />
                          ) : (
                            <Minus className="w-3 h-3" />
                          )}
                          {operation.operation === 'mint' ? 'Mint' : 'Burn'}
                        </Badge>
                      </TableCell>
                      <TableCell data-testid={`text-amount-${operation.id}`}>
                        {operation.amount.toLocaleString()} MGA
                      </TableCell>
                      <TableCell data-testid={`text-supply-before-${operation.id}`}>
                        {operation.supplyBefore?.toLocaleString() || 'N/A'}
                      </TableCell>
                      <TableCell data-testid={`text-supply-after-${operation.id}`}>
                        {operation.supplyAfter?.toLocaleString() || 'N/A'}
                      </TableCell>
                      <TableCell data-testid={`text-transaction-${operation.id}`}>
                        <div className="flex items-center gap-2">
                          <code className="text-xs bg-muted px-2 py-1 rounded">
                            {operation.transactionId.substring(0, 10)}...
                          </code>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => window.open(`https://hashscan.io/testnet/transaction/${operation.transactionId}`, '_blank')}
                            data-testid={`button-explorer-${operation.id}`}
                          >
                            <ExternalLink className="w-3 h-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}