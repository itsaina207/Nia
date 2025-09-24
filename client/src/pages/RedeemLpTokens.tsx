import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { z } from "zod";
import { 
  ArrowLeft, 
  Coins, 
  RefreshCw, 
  Wallet, 
  XCircle, 
  AlertCircle, 
  TrendingDown,
  ExternalLink
} from "lucide-react";
import { useWalletInterface } from "../services/wallets/useWalletInterface";

interface LpTokenClaim {
  id: string;
  lpTokenId: string;
  walletAddress: string;
  phoneNumber: string;
  transactionId: string;
  claimedAt: string;
  lpToken: {
    id: string;
    tokenId: string;
    amount: string;
    status: string;
  };
}

interface Registration {
  id: string;
  walletAddress: string;
  hederaAccountId?: string | null;
  phoneNumber: string;
  createdAt: string;
}

interface TreasuryInfo {
  accountId: string;
  lpTokenId: string;
}

const redeemFormSchema = z.object({
  amount: z.string()
    .min(1, "Veuillez entrer un montant")
    .refine((val) => {
      const num = parseFloat(val);
      return !isNaN(num) && num > 0;
    }, "Le montant doit être un nombre positif")
});

type RedeemFormData = z.infer<typeof redeemFormSchema>;

export default function RedeemLpTokens() {
  const { toast } = useToast();
  const { accountId, walletInterface } = useWalletInterface();
  const [lpTokenClaims, setLpTokenClaims] = useState<LpTokenClaim[]>([]);
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [treasuryInfo, setTreasuryInfo] = useState<TreasuryInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [isApproved, setIsApproved] = useState(false);

  const form = useForm<RedeemFormData>({
    resolver: zodResolver(redeemFormSchema),
    defaultValues: {
      amount: "",
    },
  });

  const fetchData = async () => {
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
        setLpTokenClaims([]);
        setIsLoading(false);
        return;
      }

      setRegistration(regResult.registration);

      // Fetch LP token claims for this wallet
      const claimsResponse = await fetch(`/api/lp-token-claims/wallet/${accountId}`);
      const claimsResult = await claimsResponse.json();

      if (claimsResult.success) {
        setLpTokenClaims(claimsResult.claims);
      } else {
        setLpTokenClaims([]);
      }

      // Fetch treasury info
      const treasuryResponse = await fetch('/api/treasury/info');
      const treasuryResult = await treasuryResponse.json();

      if (treasuryResult.success) {
        setTreasuryInfo(treasuryResult.treasury);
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
    await fetchData();
    setIsRefreshing(false);
  };

  useEffect(() => {
    fetchData();
  }, [accountId]);

  const approveTokens = async () => {
    if (!accountId || !treasuryInfo || !walletInterface) {
      toast({
        title: "Erreur",
        description: "Wallet non connecté ou treasury introuvable",
        variant: "destructive",
      });
      return;
    }

    setIsApproving(true);

    try {
      // Approve a large amount (e.g., 1000000) so user doesn't need to approve again
      const approvalAmount = 1000000;
      
      toast({
        title: "Approbation en cours...",
        description: "Veuillez signer la transaction d'approbation dans votre wallet",
      });

      // Use wallet to approve treasury to spend LP tokens
      // This requires the user to sign and pay gas fees once
      const result = await walletInterface.approveTokenAllowance(
        treasuryInfo.accountId,
        treasuryInfo.lpTokenId,
        approvalAmount
      );

      if (result) {
        setIsApproved(true);
        toast({
          title: "✅ Approbation réussie !",
          description: "Vous pouvez maintenant racheter vos LP tokens sans frais supplémentaires.",
        });
      } else {
        throw new Error("L'approbation a échoué");
      }
    } catch (error: any) {
      console.error("Error approving tokens:", error);
      toast({
        title: "Erreur d'approbation",
        description: error.message || "Impossible d'approuver les tokens",
        variant: "destructive",
      });
    } finally {
      setIsApproving(false);
    }
  };

  const onSubmit = async (data: RedeemFormData) => {
    if (!accountId || !treasuryInfo || !walletInterface) {
      toast({
        title: "Erreur",
        description: "Wallet non connecté ou treasury introuvable",
        variant: "destructive",
      });
      return;
    }

    if (!isApproved) {
      toast({
        title: "Approbation requise",
        description: "Vous devez d'abord approuver le treasury à dépenser vos LP tokens",
        variant: "destructive",
      });
      return;
    }

    const amount = parseFloat(data.amount);
    const totalClaimedTokens = lpTokenClaims.reduce(
      (sum, claim) => sum + (claim.lpToken ? parseFloat(claim.lpToken.amount) : 0), 
      0
    );

    if (amount > totalClaimedTokens) {
      toast({
        title: "Erreur",
        description: `Vous ne pouvez pas racheter plus de ${totalClaimedTokens} LP tokens`,
        variant: "destructive",
      });
      return;
    }

    setIsRedeeming(true);

    try {
      // Use meta transaction API - backend pays gas fees
      const response = await fetch("/api/tokens/redeem", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          walletAddress: accountId,
          amount: amount
        })
      });

      const result = await response.json();

      if (result.success) {
        toast({
          title: "🎉 Rachat réussi !",
          description: (
            <div className="space-y-2">
              <p>Vous avez racheté {amount} LP tokens avec succès !</p>
              <div className="text-sm space-y-1">
                <p><strong>Transaction ID:</strong> {result.transactionId}</p>
                <p><strong>Montant:</strong> {amount} LP tokens</p>
                <p><strong>Treasury:</strong> {result.to}</p>
                <p className="text-green-600">✅ Sans frais de gas pour vous !</p>
              </div>
            </div>
          ),
          duration: 10000,
        });

        // Reset form and refresh data
        form.reset();
        await refreshData();
      } else {
        throw new Error(result.error || "Transaction failed");
      }
    } catch (error: any) {
      console.error("Error redeeming LP tokens:", error);
      toast({
        title: "Erreur",
        description: error.message || "Impossible de racheter les LP tokens",
        variant: "destructive",
      });
    } finally {
      setIsRedeeming(false);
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

  // If wallet not connected
  if (!accountId) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center py-12">
          <Wallet className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-4">Connectez votre Wallet</h2>
          <p className="text-muted-foreground mb-6">
            Vous devez connecter votre wallet pour racheter vos LP tokens.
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

  const totalClaimedTokens = lpTokenClaims.reduce(
    (sum, claim) => sum + (claim.lpToken ? parseFloat(claim.lpToken.amount) : 0), 
    0
  );

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingDown className="w-8 h-8 text-orange-600" />
            <div>
              <h1 className="text-3xl font-bold">Racheter des LP Tokens</h1>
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

        {/* Back to LP Tokens link */}
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => window.location.href = "/claim-lp-tokens"}
            className="hover-elevate"
            data-testid="link-back-to-lp-tokens"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Retour à Mes LP Tokens
          </Button>
        </div>

        {isLoading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            <p className="mt-2 text-muted-foreground">Chargement des LP tokens...</p>
          </div>
        ) : (
          <>
            {/* No claimed tokens */}
            {lpTokenClaims.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <Coins className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                  <h2 className="text-xl font-semibold mb-2">Aucun LP Token réclamé</h2>
                  <p className="text-muted-foreground mb-6">
                    Vous devez d'abord réclamer des LP tokens avant de pouvoir les racheter.
                  </p>
                  <Button onClick={() => window.location.href = "/claim-lp-tokens"}>
                    Voir mes LP Tokens
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Token Balance Summary */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Vos LP Tokens disponibles</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="text-center">
                        <div className="text-3xl font-bold text-green-600" data-testid="text-total-claimable">
                          {totalClaimedTokens.toLocaleString()}
                        </div>
                        <div className="text-sm text-muted-foreground">LP Tokens réclamés</div>
                      </div>
                      <div className="text-center">
                        <div className="text-xl font-medium text-muted-foreground" data-testid="text-token-count">
                          {lpTokenClaims.length}
                        </div>
                        <div className="text-sm text-muted-foreground">Transactions réclamées</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Meta Transaction Steps */}
                <Card className="border-blue-200 bg-blue-50/50">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-blue-600">
                      <AlertCircle className="w-5 h-5" />
                      Processus de Meta Transaction (Sans frais de gas)
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className={`p-4 border rounded-lg ${isApproved ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'}`}>
                          <div className="flex items-center gap-3 mb-2">
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold ${isApproved ? 'bg-green-600 text-white' : 'bg-gray-300 text-gray-600'}`}>
                              {isApproved ? '✓' : '1'}
                            </div>
                            <span className="font-medium">Approbation</span>
                          </div>
                          <p className="text-sm text-muted-foreground mb-3">
                            Autorisez le treasury à dépenser vos LP tokens (frais uniques)
                          </p>
                          <Button 
                            onClick={approveTokens}
                            disabled={isApproving || isApproved}
                            variant={isApproved ? "secondary" : "default"}
                            size="sm"
                            className="w-full"
                            data-testid="button-approve-tokens"
                          >
                            {isApproving ? (
                              <>
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                Approbation...
                              </>
                            ) : isApproved ? (
                              "✅ Approuvé"
                            ) : (
                              "Approuver les tokens"
                            )}
                          </Button>
                        </div>
                        
                        <div className={`p-4 border rounded-lg ${isApproved ? 'bg-white border-green-200' : 'bg-gray-50 border-gray-200'}`}>
                          <div className="flex items-center gap-3 mb-2">
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold ${isApproved ? 'bg-blue-600 text-white' : 'bg-gray-300 text-gray-600'}`}>
                              2
                            </div>
                            <span className="font-medium">Rachat</span>
                          </div>
                          <p className="text-sm text-muted-foreground mb-3">
                            Rachetez vos tokens sans payer de frais (backend paie)
                          </p>
                          <div className={`text-sm ${isApproved ? 'text-green-600' : 'text-gray-500'}`}>
                            {isApproved ? "✅ Sans frais de gas pour vous !" : "Approbation requise d'abord"}
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Redeem Form */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-orange-600">
                      <TrendingDown className="w-5 h-5" />
                      Racheter des LP Tokens
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {!isApproved && (
                      <Alert className="mb-6 border-orange-200 bg-orange-50/50">
                        <AlertCircle className="h-4 w-4 text-orange-600" />
                        <AlertDescription className="text-orange-800">
                          <strong>Approbation requise:</strong> Vous devez d'abord approuver le treasury dans l'étape 1 
                          avant de pouvoir racheter vos tokens sans frais.
                        </AlertDescription>
                      </Alert>
                    )}
                    
                    <Alert className="mb-6">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        <strong>Important:</strong> Le rachat de LP tokens transfère vos tokens vers le treasury 
                        en échange de la valeur correspondante. Cette action est irréversible.
                        {treasuryInfo && (
                          <div className="mt-2 text-xs text-muted-foreground">
                            <strong>Treasury:</strong> {treasuryInfo.accountId}
                          </div>
                        )}
                      </AlertDescription>
                    </Alert>

                    <Form {...form}>
                      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                        <FormField
                          control={form.control}
                          name="amount"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Nombre de LP tokens à racheter</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Input
                                    {...field}
                                    type="number"
                                    placeholder="Ex: 1000"
                                    min="1"
                                    max={totalClaimedTokens}
                                    step="1"
                                    data-testid="input-redeem-amount"
                                  />
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="absolute right-2 top-1/2 transform -translate-y-1/2 text-xs"
                                    onClick={() => form.setValue('amount', totalClaimedTokens.toString())}
                                    data-testid="button-max-amount"
                                  >
                                    MAX
                                  </Button>
                                </div>
                              </FormControl>
                              <FormMessage />
                              <div className="text-xs text-muted-foreground">
                                Maximum disponible: {totalClaimedTokens.toLocaleString()} LP tokens
                              </div>
                            </FormItem>
                          )}
                        />

                        <Button
                          type="submit"
                          disabled={isRedeeming || !treasuryInfo || !isApproved}
                          className="w-full"
                          data-testid="button-redeem-tokens"
                        >
                          {isRedeeming ? (
                            <>
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                              Rachat en cours...
                            </>
                          ) : (
                            <>
                              <TrendingDown className="w-4 h-4 mr-2" />
                              Racheter les LP Tokens
                            </>
                          )}
                        </Button>
                      </form>
                    </Form>
                  </CardContent>
                </Card>

                {/* Claimed Tokens List */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Coins className="w-5 h-5" />
                      Vos LP Tokens réclamés ({lpTokenClaims.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {lpTokenClaims.map((claim) => (
                        <div
                          key={claim.id}
                          className="border rounded-lg p-4 bg-green-50 border-green-200"
                          data-testid={`claimed-token-${claim.id}`}
                        >
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                            <div>
                              <p className="font-medium text-green-600">
                                {claim.lpToken ? parseFloat(claim.lpToken.amount).toLocaleString() : 0} LP
                              </p>
                              <p className="text-sm text-muted-foreground">
                                Token ID: {claim.lpToken?.tokenId || 'Unknown'}
                              </p>
                            </div>
                            <div>
                              <Badge variant="default" className="text-green-600 bg-green-50">
                                Réclamé
                              </Badge>
                              <p className="text-sm text-muted-foreground mt-1">
                                {formatDate(claim.claimedAt)}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs text-muted-foreground">Transaction ID</p>
                              <p className="text-xs font-mono break-all">
                                {claim.transactionId}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}