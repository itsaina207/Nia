import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Coins, Clock, Smartphone, RefreshCw, CheckCircle, XCircle, Wallet, ExternalLink, Settings, AlertCircle, PieChart, ArrowDownToLine } from "lucide-react";
import { useWalletInterface } from "../services/wallets/useWalletInterface";
import { TokenId } from "@hashgraph/sdk";
import { PieChart as RechartsPieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";

interface LpTokenClaim {
  id: string;
  lpTokenId: string;
  walletAddress: string;
  phoneNumber: string;
  transactionId: string;
  claimedAt: string;
}

interface LpToken {
  id: string;
  paymentLogId: string;
  tokenId: string;
  baseTokenId: string;
  amount: string;
  phoneNumber: string;
  status: string;
  createdAt: string;
  claim?: LpTokenClaim;
}

interface Registration {
  id: string;
  walletAddress: string;
  hederaAccountId?: string | null;
  phoneNumber: string;
  createdAt: string;
}

interface TokenStats {
  mgaTotalSupply: string;
  lpTotalSupply: string;
  totalUserLpTokens: number;
  mgaTokenId: string;
  lpTokenId: string;
}

export default function ClaimLpTokens() {
  const { toast } = useToast();
  const { accountId, walletInterface } = useWalletInterface();
  const [lpTokens, setLpTokens] = useState<LpToken[]>([]);
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [claimingTokenIds, setClaimingTokenIds] = useState<Set<string>>(new Set());
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const [hederaAccountInput, setHederaAccountInput] = useState("");
  const [isUpdatingAccount, setIsUpdatingAccount] = useState(false);
  const [tokenStats, setTokenStats] = useState<TokenStats | null>(null);
  const [redeemDialogOpen, setRedeemDialogOpen] = useState(false);
  const [redeemAmount, setRedeemAmount] = useState("");
  const [isRedeeming, setIsRedeeming] = useState(false);

  const checkRegistrationAndFetchTokens = async () => {
    if (!accountId) {
      setIsLoading(false);
      return;
    }

    try {
      // Check if wallet is registered
      const regResponse = await fetch(`/api/registrations/wallet/${accountId}`);
      const regResult = await regResponse.json();

      if (!regResult.success || !regResult.isRegistered) {
        setRegistration(null);
        setLpTokens([]);
        setIsLoading(false);
        return;
      }

      setRegistration(regResult.registration);

      // Fetch LP tokens for this phone number
      const tokensResponse = await fetch(`/api/lp-tokens/phone/${regResult.registration.phoneNumber}`);
      const tokensResult = await tokensResponse.json();

      if (tokensResult.success) {
        setLpTokens(tokensResult.lpTokens);
      } else {
        setLpTokens([]);
      }

      // Fetch MGA token statistics
      try {
        const statsResponse = await fetch('/api/tokens/mga/stats');
        const statsResult = await statsResponse.json();
        
        if (statsResult.success) {
          setTokenStats(statsResult.stats);
        }
      } catch (error: any) {
        console.error("Error fetching token stats:", error);
      }
    } catch (error: any) {
      console.error("Error fetching data:", error);
      toast({
        title: "Erreur",
        description: "Impossible de charger les données",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const refreshData = async () => {
    setIsRefreshing(true);
    await checkRegistrationAndFetchTokens();
    setIsRefreshing(false);
  };

  useEffect(() => {
    checkRegistrationAndFetchTokens();
  }, [accountId]);

  const claimLpToken = async (lpToken: LpToken) => {
    if (!accountId || !registration) {
      toast({
        title: "Erreur",
        description: "Wallet non connecté ou non enregistré",
        variant: "destructive",
      });
      return;
    }

    setClaimingTokenIds(prev => new Set([...Array.from(prev), lpToken.id]));

    try {
      const response = await fetch("/api/lp-tokens/claim", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          lpTokenId: lpToken.id,
          walletAddress: accountId,
        }),
      });

      const result = await response.json();

      if (result.success) {
        // Create a detailed success toast with transaction info
        const toastDescription = (
          <div className="space-y-2">
            <p>{result.message || `Vous avez réclamé ${lpToken.amount} LP tokens avec succès !`}</p>
            {result.transactionId && (
              <div className="text-sm space-y-1">
                <p><strong>Transaction ID:</strong> {result.transactionId}</p>
                <p><strong>Token ID:</strong> {result.tokenId} ({result.tokenSymbol || 'LPaMGA'})</p>
                {result.explorerUrl && (
                  <p>
                    <a 
                      href={result.explorerUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-800 underline"
                    >
                      🔍 Voir sur HashScan Explorer
                    </a>
                  </p>
                )}
              </div>
            )}
          </div>
        );
        
        toast({
          title: "🎉 LP Tokens réclamés !",
          description: toastDescription,
          duration: 10000, // Show longer to let user read transaction details
        });
        
        // Refresh the data to show updated status
        await checkRegistrationAndFetchTokens();
      } else {
        throw new Error(result.error || "Claim failed");
      }
    } catch (error: any) {
      console.error("Error claiming LP token:", error);
      toast({
        title: "Erreur",
        description: error.message || "Impossible de réclamer les LP tokens",
        variant: "destructive",
      });
    } finally {
      setClaimingTokenIds(prev => {
        const newSet = new Set(Array.from(prev));
        newSet.delete(lpToken.id);
        return newSet;
      });
    }
  };

  const redeemLpTokens = async () => {
    if (!accountId || !registration) {
      toast({
        title: "Erreur",
        description: "Wallet non connecté ou non enregistré",
        variant: "destructive",
      });
      return;
    }

    const amount = parseFloat(redeemAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({
        title: "Erreur",
        description: "Veuillez saisir une quantité valide",
        variant: "destructive",
      });
      return;
    }

    const totalClaimedAmount = claimedTokens.reduce((sum, token) => sum + parseFloat(token.amount), 0);
    if (amount > totalClaimedAmount) {
      toast({
        title: "Erreur",
        description: `Quantité insuffisante. Vous avez ${totalClaimedAmount} LP tokens disponibles.`,
        variant: "destructive",
      });
      return;
    }

    setIsRedeeming(true);

    try {
      console.log(`🔄 Calling pool.removeLiquidity for ${amount} LP tokens from wallet ${accountId}`);
      
      toast({
        title: "🔥 Signature requise",
        description: "Signez la transaction dans votre wallet pour brûler vos LP tokens",
        duration: 5000,
      });

      // Check wallet type and handle accordingly
      if (accountId.startsWith("0x")) {
        // MetaMask wallet - use pool contract approach
        console.log("🔄 Using MetaMask - calling pool contract removeLiquidity");
        
        // Call pool contract removeLiquidity via MetaMask
        const response = await fetch("/api/lp-tokens/remove-liquidity", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            walletAddress: accountId,
            lpAmount: amount,
            minAmountA: amount, // 1:1 minimum for now
            minAmountB: 0,      // No minimum for second asset
            receiverAddress: accountId
          }),
        });

        const result = await response.json();
        
        if (!result.success) {
          throw new Error(result.error || "Pool removeLiquidity failed");
        }

        console.log(`✅ Pool removeLiquidity successful. Transaction: ${result.transactionId}`);
        
        // Create success toast for pool contract approach
        const toastDescription = (
          <div className="space-y-2">
            <p>🎉 LP tokens rachetés avec succès via pool AMM !</p>
            <div className="text-sm space-y-1">
              <p><strong>Transaction:</strong> {result.transactionId}</p>
              <p><strong>LP tokens brûlés:</strong> {amount}</p>
              <p><strong>MGA reçus:</strong> {result.amountA || amount}</p>
              <p><strong>Mobile money:</strong> {result.amountA || amount} unités vers {registration.phoneNumber}</p>
              <p>
                <a 
                  href={`https://hashscan.io/testnet/transaction/${result.transactionId}`} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 underline"
                >
                  🔍 Voir sur HashScan Explorer
                </a>
              </p>
            </div>
          </div>
        );
        
        toast({
          title: "🔥 LP Tokens rachetés !",
          description: toastDescription,
          duration: 10000,
        });
        
        // Close dialog and reset form
        setRedeemDialogOpen(false);
        setRedeemAmount("");
        
        // Refresh the data to show updated balances
        await checkRegistrationAndFetchTokens();
        return; // Exit early for MetaMask path
        
      } else {
        // WalletConnect - use direct burn approach
        console.log("🔥 Using WalletConnect - direct token burn");
        
        const LP_TOKEN_ID = "0.0.6890233"; // Real LP aMGA Stablecoin token

        // User signs transaction in their wallet to burn LP tokens
        const burnTransactionId = await walletInterface.burnToken(TokenId.fromString(LP_TOKEN_ID), amount);
        
        if (!burnTransactionId) {
          throw new Error("Transaction de burn annulée ou échouée");
        }

        console.log(`✅ User burned ${amount} LP tokens. Transaction: ${burnTransactionId}`);

        // Notify backend about the burn for mobile money processing
        const response = await fetch("/api/lp-tokens/redeem", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            walletAddress: accountId,
            amount: amount.toString(),
            userBurnTransactionId: burnTransactionId.toString(),
          }),
        });

        const result = await response.json();

        if (!result.success) {
          throw new Error(result.error || "Processing of mobile money failed");
        }

        console.log(`✅ Mobile money processing successful. Transaction: ${burnTransactionId}`);

        // Create success toast for direct burn approach
        const toastDescription = (
          <div className="space-y-2">
            <p>🎉 LP tokens rachetés avec succès !</p>
            <div className="text-sm space-y-1">
              <p><strong>Transaction de burn:</strong> {burnTransactionId.toString()}</p>
              <p><strong>LP tokens brûlés:</strong> {amount}</p>
              <p><strong>Mobile money:</strong> {amount} unités vers {registration.phoneNumber}</p>
              <p>
                <a 
                  href={`https://hashscan.io/testnet/transaction/${burnTransactionId.toString()}`} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 underline"
                >
                  🔍 Voir sur HashScan Explorer
                </a>
              </p>
            </div>
          </div>
        );
        
        toast({
          title: "🔥 LP Tokens rachetés !",
          description: toastDescription,
          duration: 10000,
        });
        
        // Close dialog and reset form
        setRedeemDialogOpen(false);
        setRedeemAmount("");
        
        // Refresh the data to show updated balances
        await checkRegistrationAndFetchTokens();
      }
    } catch (error: any) {
      console.error("Error calling pool removeLiquidity:", error);
      toast({
        title: "Erreur",
        description: error.message || "Impossible de racheter les LP tokens",
        variant: "destructive",
      });
    } finally {
      setIsRedeeming(false);
    }
  };

  const updateHederaAccount = async () => {
    if (!accountId || !hederaAccountInput.trim()) {
      toast({
        title: "Erreur",
        description: "Veuillez saisir un Account ID Hedera valide",
        variant: "destructive",
      });
      return;
    }

    setIsUpdatingAccount(true);

    try {
      const response = await fetch(`/api/registrations/${accountId}/hedera-account`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          hederaAccountId: hederaAccountInput.trim(),
        }),
      });

      const result = await response.json();

      if (result.success) {
        setRegistration(result.registration);
        setUpdateDialogOpen(false);
        setHederaAccountInput("");
        
        toast({
          title: "Succès",
          description: `Account ID Hedera mis à jour: ${result.resolvedAccountId}`,
        });
      } else {
        throw new Error(result.error || "Mise à jour échouée");
      }
    } catch (error: any) {
      console.error("Error updating Hedera account:", error);
      toast({
        title: "Erreur",
        description: error.message || "Impossible de mettre à jour l'Account ID Hedera",
        variant: "destructive",
      });
    } finally {
      setIsUpdatingAccount(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary" className="text-yellow-600 bg-yellow-50">Disponible</Badge>;
      case "airdropped":
        return <Badge variant="default" className="text-blue-600 bg-blue-50">Airdroppé</Badge>;
      case "claimed":
        return <Badge variant="default" className="text-green-600 bg-green-50">Réclamé</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending":
        return <Coins className="w-4 h-4 text-yellow-500" />;
      case "airdropped":
        return <CheckCircle className="w-4 h-4 text-blue-500" />;
      case "claimed":
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-500" />;
    }
  };

  const isValidHederaTransactionId = (transactionId: string): boolean => {
    // Valid Hedera transaction ID format: 0.0.XXXXXX@timestamp
    return /^0\.0\.[0-9]+@[0-9]+\.[0-9]+$/.test(transactionId);
  };

  // If wallet not connected
  if (!accountId) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center py-12">
          <Wallet className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-4">Connectez votre Wallet</h2>
          <p className="text-muted-foreground mb-6">
            Vous devez connecter votre wallet pour voir vos LP tokens disponibles.
          </p>
        </div>
      </div>
    );
  }

  // If wallet not registered
  if (!isLoading && !registration) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center py-12">
          <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-4">Wallet non enregistré</h2>
          <p className="text-muted-foreground mb-6">
            Votre wallet n'est pas enregistré. Veuillez d'abord vous inscrire pour accéder aux LP tokens.
          </p>
          <Button onClick={() => window.location.href = "/"}>
            S'inscrire maintenant
          </Button>
        </div>
      </div>
    );
  }

  const pendingTokens = lpTokens.filter(token => token.status === "pending");
  const airdropedTokens = lpTokens.filter(token => token.status === "airdropped");
  const claimedTokens = lpTokens.filter(token => token.status === "claimed");
  const totalLpAmount = lpTokens.reduce((sum, token) => sum + parseFloat(token.amount), 0);
  const availableLpAmount = pendingTokens.reduce((sum, token) => sum + parseFloat(token.amount), 0);
  const airdropedAmount = airdropedTokens.reduce((sum, token) => sum + parseFloat(token.amount), 0);

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Coins className="w-8 h-8 text-primary" />
            <div>
              <h1 className="text-3xl font-bold">Mes LP Tokens</h1>
              {registration && (
                <p className="text-muted-foreground">
                  Téléphone: {registration.phoneNumber}
                </p>
              )}
            </div>
          </div>
          <Button
            onClick={refreshData}
            disabled={isRefreshing}
            variant="outline"
            size="sm"
            data-testid="button-refresh"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
            Actualiser
          </Button>
        </div>

        {/* Missing Hedera Account ID Alert */}
        {registration && !registration.hederaAccountId && (
          <Alert className="border-yellow-500 bg-yellow-50">
            <AlertCircle className="h-4 w-4 text-yellow-500" />
            <div className="flex-1">
              <AlertDescription className="text-yellow-800">
                <div className="flex items-center justify-between">
                  <div>
                    <strong>Account ID Hedera manquant</strong>
                    <p className="mt-1">Votre Account ID Hedera est requis pour réclamer vos LP tokens via les airdrops.</p>
                  </div>
                  <Dialog open={updateDialogOpen} onOpenChange={setUpdateDialogOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm" className="ml-4">
                        <Settings className="w-4 h-4 mr-2" />
                        Ajouter Account ID
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Ajouter votre Account ID Hedera</DialogTitle>
                        <DialogDescription>
                          Entrez votre Account ID Hedera (format: 0.0.123456) ou votre adresse EVM (0x...) pour pouvoir recevoir les airdrops de LP tokens.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="hedera-account" className="text-right">
                            Account ID
                          </Label>
                          <Input
                            id="hedera-account"
                            placeholder="0.0.123456 ou 0x..."
                            value={hederaAccountInput}
                            onChange={(e) => setHederaAccountInput(e.target.value)}
                            className="col-span-3"
                            data-testid="input-update-hedera-account"
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button
                          onClick={updateHederaAccount}
                          disabled={isUpdatingAccount}
                          data-testid="button-update-account"
                        >
                          {isUpdatingAccount ? "Mise à jour..." : "Mettre à jour"}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              </AlertDescription>
            </div>
          </Alert>
        )}

        {isLoading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            <p className="mt-2 text-muted-foreground">Chargement des LP tokens...</p>
          </div>
        ) : (
          <>
            {/* Stats Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Résumé de vos LP Tokens</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary" data-testid="text-total-lp-tokens">
                      {lpTokens.length}
                    </div>
                    <div className="text-sm text-muted-foreground">Total LP Tokens</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-yellow-600" data-testid="text-available-amount">
                      {availableLpAmount.toLocaleString()}
                    </div>
                    <div className="text-sm text-muted-foreground">Disponibles</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600" data-testid="text-airdropped-amount">
                      {airdropedAmount.toLocaleString()}
                    </div>
                    <div className="text-sm text-muted-foreground">Airdroppés</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600" data-testid="text-claimed-amount">
                      {claimedTokens.reduce((sum, token) => sum + parseFloat(token.amount), 0).toLocaleString()}
                    </div>
                    <div className="text-sm text-muted-foreground">Réclamés</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Portfolio Distribution Pie Chart */}
            {tokenStats && registration && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <PieChart className="w-5 h-5" />
                    Ma part dans le MGA Stablecoin
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="flex items-center justify-center">
                      <ResponsiveContainer width="100%" height={250}>
                        <RechartsPieChart>
                          <Pie
                            data={[
                              {
                                name: "Mes LP Tokens",
                                // Trait minimal mais visible : 0.8% minimum pour l'affichage
                                value: Math.max(totalLpAmount, parseFloat(tokenStats.lpTotalSupply) * 0.008),
                                actualValue: totalLpAmount,
                                color: "#2563eb"
                              },
                              {
                                name: "Autres détenteurs", 
                                value: parseFloat(tokenStats.lpTotalSupply) - Math.max(totalLpAmount, parseFloat(tokenStats.lpTotalSupply) * 0.008),
                                color: "#f3f4f6"
                              }
                            ]}
                            cx="50%"
                            cy="50%"
                            innerRadius={45}
                            outerRadius={85}
                            paddingAngle={0.5}
                            dataKey="value"
                            stroke="#ffffff"
                            strokeWidth={1}
                          >
                            <Cell fill="#2563eb" stroke="#ffffff" strokeWidth={1} />
                            <Cell fill="#f3f4f6" stroke="#ffffff" strokeWidth={0.5} />
                          </Pie>
                          <Tooltip 
                            formatter={(value, name, props) => {
                              // Affiche la vraie valeur pour "Mes LP Tokens"
                              const actualValue = props?.payload?.actualValue || value;
                              return [
                                `${(+actualValue).toLocaleString()} LP`,
                                name
                              ];
                            }}
                            labelFormatter={() => "Distribution des LP Tokens"}
                          />
                          <Legend />
                        </RechartsPieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex flex-col justify-center space-y-4">
                      <div className="text-center">
                        <div className="text-3xl font-bold text-primary mb-2">
                          {totalLpAmount > 0 && parseFloat(tokenStats.lpTotalSupply) > 0 
                            ? ((totalLpAmount / parseFloat(tokenStats.lpTotalSupply)) * 100).toFixed(2)
                            : "0.00"
                          }%
                        </div>
                        <div className="text-sm text-muted-foreground">de la supply totale</div>
                      </div>
                      
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Mes LP Tokens:</span>
                          <span className="font-medium text-blue-600">
                            {totalLpAmount.toLocaleString()} LP
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Supply totale:</span>
                          <span className="font-medium">
                            {parseFloat(tokenStats.lpTotalSupply).toLocaleString()} LP
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Token ID:</span>
                          <span className="font-mono text-xs">
                            {tokenStats.lpTokenId}
                          </span>
                        </div>
                      </div>
                      
                      <div className="text-xs text-muted-foreground pt-2 border-t">
                        💡 Plus vous contribuez au mobile money, plus votre part augmente
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Available LP Tokens for Claim */}
            {pendingTokens.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-yellow-600">
                    <Coins className="w-5 h-5" />
                    LP Tokens disponibles ({pendingTokens.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {pendingTokens.map((token) => (
                      <div
                        key={token.id}
                        className="border rounded-lg p-4 bg-yellow-50 border-yellow-200"
                        data-testid={`available-token-${token.id}`}
                      >
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                          <div className="flex items-center gap-2">
                            {getStatusIcon(token.status)}
                            <div>
                              <p className="font-medium text-yellow-600">
                                {parseFloat(token.amount).toLocaleString()} LP
                              </p>
                              <p className="text-xs text-muted-foreground">Montant</p>
                            </div>
                          </div>
                          
                          <div>
                            <p className="text-sm" data-testid={`token-date-${token.id}`}>
                              {formatDate(token.createdAt)}
                            </p>
                            <p className="text-xs text-muted-foreground">Créé le</p>
                          </div>
                          
                          <div>
                            {getStatusBadge(token.status)}
                          </div>
                          
                          <div className="flex justify-end">
                            <Button
                              onClick={() => claimLpToken(token)}
                              disabled={claimingTokenIds.has(token.id)}
                              size="sm"
                              data-testid={`button-claim-${token.id}`}
                            >
                              {claimingTokenIds.has(token.id) ? (
                                <>
                                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                                  Réclamation...
                                </>
                              ) : (
                                <>
                                  <Coins className="w-4 h-4 mr-2" />
                                  Réclamer
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Airdropped LP Tokens - Waiting for wallet claim */}
            {airdropedTokens.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-blue-600">
                    <CheckCircle className="w-5 h-5" />
                    LP Tokens airdroppés ({airdropedTokens.length})
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Ces tokens ont été airdroppés vers votre wallet. Vous devez peut-être les réclamer dans votre wallet Hedera.
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {airdropedTokens.map((token) => (
                      <div
                        key={token.id}
                        className="border rounded-lg p-4 bg-blue-50 border-blue-200"
                        data-testid={`airdropped-token-${token.id}`}
                      >
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                          <div className="flex items-center gap-2">
                            {getStatusIcon(token.status)}
                            <div>
                              <p className="font-medium text-blue-600">
                                {parseFloat(token.amount).toLocaleString()} LP
                              </p>
                              <p className="text-xs text-muted-foreground">Airdroppé</p>
                            </div>
                          </div>
                          
                          <div>
                            <p className="text-sm">
                              {formatDate(token.createdAt)}
                            </p>
                            <p className="text-xs text-muted-foreground">Airdroppé le</p>
                          </div>
                          
                          <div>
                            {getStatusBadge(token.status)}
                          </div>
                          
                          <div className="flex flex-col gap-1">
                            {token.claim && token.claim.transactionId ? (
                              <>
                                <p className="text-xs text-muted-foreground truncate" title={token.claim.transactionId}>
                                  TX: {token.claim.transactionId.split('@')[0]}...
                                </p>
                                <a
                                  href={`https://hashscan.io/testnet/transaction/${token.claim.transactionId}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 hover:underline"
                                  data-testid={`link-airdrop-transaction-${token.id}`}
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  Explorer
                                </a>
                              </>
                            ) : (
                              <p className="text-xs text-blue-600">Vérifiez wallet</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Redeem LP Tokens Section */}
            {claimedTokens.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-orange-600">
                    <ArrowDownToLine className="w-5 h-5" />
                    Racheter mes LP Tokens
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Échangez vos LP tokens réclamés contre du mobile money.
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="text-center">
                          <div className="text-2xl font-bold text-orange-600" data-testid="text-redeemable-amount">
                            {claimedTokens.reduce((sum, token) => sum + parseFloat(token.amount), 0).toLocaleString()}
                          </div>
                          <div className="text-sm text-muted-foreground">LP Tokens disponibles</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-green-600">
                            1:1
                          </div>
                          <div className="text-sm text-muted-foreground">Taux de change</div>
                        </div>
                        <div className="text-center">
                          <div className="text-lg font-medium text-muted-foreground">
                            {registration?.phoneNumber}
                          </div>
                          <div className="text-sm text-muted-foreground">Mobile money vers</div>
                        </div>
                      </div>
                    </div>

                    <Dialog open={redeemDialogOpen} onOpenChange={setRedeemDialogOpen}>
                      <DialogTrigger asChild>
                        <Button 
                          variant="outline" 
                          className="w-full border-orange-500 text-orange-600 hover:bg-orange-50"
                          data-testid="button-open-redeem-dialog"
                        >
                          <ArrowDownToLine className="w-4 h-4 mr-2" />
                          Racheter LP Tokens
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Racheter LP Tokens</DialogTitle>
                          <DialogDescription>
                            Entrez le nombre de LP tokens que vous souhaitez racheter contre du mobile money.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                          <div className="space-y-2">
                            <Label htmlFor="redeem-amount">Quantité à racheter</Label>
                            <Input
                              id="redeem-amount"
                              type="number"
                              placeholder="ex: 100"
                              value={redeemAmount}
                              onChange={(e) => setRedeemAmount(e.target.value)}
                              min="1"
                              max={claimedTokens.reduce((sum, token) => sum + parseFloat(token.amount), 0)}
                              data-testid="input-redeem-amount"
                            />
                            <p className="text-sm text-muted-foreground">
                              Maximum disponible: {claimedTokens.reduce((sum, token) => sum + parseFloat(token.amount), 0).toLocaleString()} LP tokens
                            </p>
                          </div>
                          
                          {redeemAmount && !isNaN(parseFloat(redeemAmount)) && parseFloat(redeemAmount) > 0 && (
                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                              <div className="text-sm space-y-1">
                                <div className="flex justify-between">
                                  <span>LP Tokens à racheter:</span>
                                  <span className="font-medium">{parseFloat(redeemAmount).toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Mobile money à recevoir:</span>
                                  <span className="font-medium text-green-600">{parseFloat(redeemAmount).toLocaleString()} unités</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Téléphone destinataire:</span>
                                  <span className="font-medium">{registration?.phoneNumber}</span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                        <DialogFooter>
                          <Button
                            variant="outline"
                            onClick={() => {
                              setRedeemDialogOpen(false);
                              setRedeemAmount("");
                            }}
                          >
                            Annuler
                          </Button>
                          <Button
                            onClick={redeemLpTokens}
                            disabled={isRedeeming || !redeemAmount || parseFloat(redeemAmount) <= 0}
                            className="bg-orange-600 hover:bg-orange-700"
                            data-testid="button-confirm-redeem"
                          >
                            {isRedeeming ? (
                              <>
                                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                                Rachat en cours...
                              </>
                            ) : (
                              <>
                                <ArrowDownToLine className="w-4 h-4 mr-2" />
                                Confirmer le rachat
                              </>
                            )}
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Claimed LP Tokens History */}
            {claimedTokens.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-green-600">
                    <CheckCircle className="w-5 h-5" />
                    LP Tokens réclamés ({claimedTokens.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {claimedTokens.map((token) => (
                      <div
                        key={token.id}
                        className="border rounded-lg p-4 bg-green-50 border-green-200"
                        data-testid={`claimed-token-${token.id}`}
                      >
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                          <div className="flex items-center gap-2">
                            {getStatusIcon(token.status)}
                            <div>
                              <p className="font-medium text-green-600">
                                {parseFloat(token.amount).toLocaleString()} LP
                              </p>
                              <p className="text-xs text-muted-foreground">Montant réclamé</p>
                            </div>
                          </div>
                          
                          <div>
                            <p className="text-sm">
                              {formatDate(token.createdAt)}
                            </p>
                            <p className="text-xs text-muted-foreground">Date de création</p>
                          </div>
                          
                          <div>
                            {getStatusBadge(token.status)}
                          </div>
                          
                          <div className="flex flex-col gap-1">
                            {token.claim && token.claim.transactionId ? (
                              <>
                                <p className="text-xs text-muted-foreground truncate" title={token.claim.transactionId}>
                                  {isValidHederaTransactionId(token.claim.transactionId) 
                                    ? `TX: ${token.claim.transactionId.split('@')[0]}...`
                                    : `Ancien claim`
                                  }
                                </p>
                                {isValidHederaTransactionId(token.claim.transactionId) ? (
                                  <a
                                    href={`https://hashscan.io/testnet/transaction/${token.claim.transactionId}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 hover:underline"
                                    data-testid={`link-transaction-${token.id}`}
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                    Explorer
                                  </a>
                                ) : (
                                  <p className="text-xs text-orange-600">Avant blockchain</p>
                                )}
                              </>
                            ) : (
                              <p className="text-xs text-muted-foreground">Pas de TX ID</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* No tokens message */}
            {lpTokens.length === 0 && (
              <Card>
                <CardContent className="text-center py-12">
                  <Coins className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-xl font-semibold mb-2">Aucun LP token disponible</h3>
                  <p className="text-muted-foreground">
                    Vous n'avez pas encore de LP tokens associés à votre numéro de téléphone.
                  </p>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}