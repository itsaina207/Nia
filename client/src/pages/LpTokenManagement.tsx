import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Coins, Clock, Smartphone, ExternalLink, RefreshCw, CheckCircle, XCircle } from "lucide-react";

interface LpToken {
  id: string;
  paymentLogId: string;
  tokenId: string;
  baseTokenId: string;
  amount: string;
  phoneNumber: string;
  status: string;
  createdAt: string;
}

interface LpTokenClaim {
  id: string;
  lpTokenId: string;
  walletAddress: string;
  phoneNumber: string;
  transactionId: string;
  claimedAt: string;
}

export default function LpTokenManagement() {
  const { toast } = useToast();
  const [lpTokens, setLpTokens] = useState<LpToken[]>([]);
  const [claims, setClaims] = useState<LpTokenClaim[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const fetchData = async (isRefresh = false) => {
    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const [lpTokensResponse, claimsResponse] = await Promise.all([
        fetch("/api/lp-tokens"),
        fetch("/api/lp-token-claims")
      ]);
      
      if (!lpTokensResponse.ok || !claimsResponse.ok) {
        throw new Error("Failed to fetch data");
      }
      
      const [lpTokensResult, claimsResult] = await Promise.all([
        lpTokensResponse.json(),
        claimsResponse.json()
      ]);
      
      if (lpTokensResult.success && claimsResult.success) {
        setLpTokens(lpTokensResult.lpTokens);
        setClaims(claimsResult.claims);
      } else {
        throw new Error("Failed to load data");
      }
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de charger les données",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const generateMissingLpTokens = async () => {
    setIsGenerating(true);
    
    try {
      const response = await fetch("/api/lp-tokens/generate-missing", {
        method: "POST",
      });
      
      if (!response.ok) {
        throw new Error("Failed to generate missing LP tokens");
      }
      
      const result = await response.json();
      
      if (result.success) {
        toast({
          title: "Succès",
          description: `${result.createdCount} LP tokens créés pour les paiements existants`,
        });
        
        // Refresh data to show new tokens
        await fetchData();
      } else {
        throw new Error("Failed to generate LP tokens");
      }
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de générer les LP tokens manquants",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary" className="text-yellow-600 bg-yellow-50">En attente</Badge>;
      case "claimed":
        return <Badge variant="default" className="text-green-600 bg-green-50">Réclamé</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending":
        return <XCircle className="w-4 h-4 text-yellow-500" />;
      case "claimed":
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-500" />;
    }
  };

  // Calculate statistics
  const totalLpTokens = lpTokens.length;
  const pendingTokens = lpTokens.filter(token => token.status === "pending").length;
  const claimedTokens = lpTokens.filter(token => token.status === "claimed").length;
  const totalLpAmount = lpTokens.reduce((sum, token) => sum + parseFloat(token.amount), 0);

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Coins className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-bold">LP Token Management</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={generateMissingLpTokens}
              disabled={isGenerating}
              variant="default"
              size="sm"
              data-testid="button-generate-missing"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Génération...
                </>
              ) : (
                <>
                  <Coins className="w-4 h-4 mr-2" />
                  Générer LP Tokens manquants
                </>
              )}
            </Button>
            <Button
              onClick={() => fetchData(true)}
              disabled={isRefreshing}
              variant="outline"
              size="sm"
              data-testid="button-refresh"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
              Actualiser
            </Button>
          </div>
        </div>

        {/* Stats Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Résumé LP Tokens</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-primary" data-testid="text-total-lp-tokens">
                  {totalLpTokens}
                </div>
                <div className="text-sm text-muted-foreground">LP Tokens totaux</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-600" data-testid="text-pending-tokens">
                  {pendingTokens}
                </div>
                <div className="text-sm text-muted-foreground">En attente</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600" data-testid="text-claimed-tokens">
                  {claimedTokens}
                </div>
                <div className="text-sm text-muted-foreground">Réclamés</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600" data-testid="text-total-lp-amount">
                  {totalLpAmount.toLocaleString()}
                </div>
                <div className="text-sm text-muted-foreground">Montant total LP</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* LP Tokens List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Coins className="w-5 h-5" />
              Liste des LP Tokens
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                <p className="mt-2 text-muted-foreground">Chargement des LP tokens...</p>
              </div>
            ) : lpTokens.length === 0 ? (
              <div className="text-center py-8">
                <Coins className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">Aucun LP token créé</p>
              </div>
            ) : (
              <div className="space-y-4">
                {lpTokens.map((token) => {
                  const claim = claims.find(c => c.lpTokenId === token.id);
                  return (
                    <div
                      key={token.id}
                      className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
                      data-testid={`lp-token-entry-${token.id}`}
                    >
                      <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
                        {/* Status */}
                        <div className="flex items-center gap-2">
                          {getStatusIcon(token.status)}
                          <div>
                            {getStatusBadge(token.status)}
                            <p className="text-xs text-muted-foreground mt-1">Statut</p>
                          </div>
                        </div>

                        {/* Phone */}
                        <div className="flex items-center gap-2">
                          <Smartphone className="w-4 h-4 text-muted-foreground" />
                          <div>
                            <p className="font-medium" data-testid={`text-phone-${token.id}`}>
                              {token.phoneNumber}
                            </p>
                            <p className="text-xs text-muted-foreground">Téléphone</p>
                          </div>
                        </div>

                        {/* LP Amount */}
                        <div className="flex items-center gap-2">
                          <Coins className="w-4 h-4 text-muted-foreground" />
                          <div>
                            <p className="font-medium text-blue-600" data-testid={`text-lp-amount-${token.id}`}>
                              {parseFloat(token.amount).toLocaleString()}
                            </p>
                            <p className="text-xs text-muted-foreground">LP Tokens</p>
                          </div>
                        </div>

                        {/* Token ID */}
                        <div className="flex items-center gap-2">
                          <div>
                            <p className="text-sm font-mono text-muted-foreground" data-testid={`text-token-id-${token.id}`}>
                              {token.tokenId.length > 20 ? `${token.tokenId.substring(0, 20)}...` : token.tokenId}
                            </p>
                            <p className="text-xs text-muted-foreground">Token ID</p>
                          </div>
                        </div>

                        {/* Date */}
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-muted-foreground" />
                          <div>
                            <p className="text-sm" data-testid={`text-date-${token.id}`}>
                              {formatDate(token.createdAt)}
                            </p>
                            <p className="text-xs text-muted-foreground">Créé le</p>
                          </div>
                        </div>

                        {/* Claimed by (if applicable) */}
                        <div className="flex items-center gap-2">
                          {claim ? (
                            <div>
                              <p className="text-sm font-mono text-green-600" data-testid={`text-claimed-by-${token.id}`}>
                                {claim.walletAddress.substring(0, 8)}...
                              </p>
                              <p className="text-xs text-muted-foreground">Réclamé par</p>
                            </div>
                          ) : (
                            <div>
                              <p className="text-sm text-muted-foreground">-</p>
                              <p className="text-xs text-muted-foreground">Non réclamé</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Claims Summary */}
        {claims.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5" />
                Historique des réclamations
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {claims.map((claim) => (
                  <div
                    key={claim.id}
                    className="border rounded-lg p-3 bg-green-50 border-green-200"
                    data-testid={`claim-entry-${claim.id}`}
                  >
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-sm">
                      <div>
                        <p className="font-medium">Wallet: {claim.walletAddress.substring(0, 8)}...</p>
                      </div>
                      <div>
                        <p>Téléphone: {claim.phoneNumber}</p>
                      </div>
                      <div>
                        <p>Transaction: {claim.transactionId}</p>
                      </div>
                      <div>
                        <p>Réclamé le: {formatDate(claim.claimedAt)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}