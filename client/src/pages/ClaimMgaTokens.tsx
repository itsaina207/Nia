import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Coins, Clock, Smartphone, RefreshCw, CheckCircle, XCircle, Wallet, ExternalLink, Settings, AlertCircle, Copy, ArrowDownToLine, History } from "lucide-react";
import { useWalletInterface } from "../services/wallets/useWalletInterface";
import { TokenId, TransferTransaction, AccountId } from "@hashgraph/sdk";
import { useLocation } from "wouter";

interface MgaClaim {
  id: string;
  paymentLogId: string;
  phoneNumber: string;
  mgaAmount: string;
  mgaTokenId: string;
  status: string;
  transactionId?: string | null;
  createdAt: string;
}

interface Registration {
  id: string;
  walletAddress: string;
  hederaAccountId?: string | null;
  phoneNumber: string;
  createdAt: string;
}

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

export default function ClaimMgaTokens() {
  const { toast } = useToast();
  const { accountId, walletInterface } = useWalletInterface();
  const [, setLocation] = useLocation();
  const [mgaClaims, setMgaClaims] = useState<MgaClaim[]>([]);
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [claimingTokenIds, setClaimingTokenIds] = useState<Set<string>>(new Set());
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const [hederaAccountInput, setHederaAccountInput] = useState("");
  const [isUpdatingAccount, setIsUpdatingAccount] = useState(false);
  const [associationDialogOpen, setAssociationDialogOpen] = useState(false);
  const [associationInstructions, setAssociationInstructions] = useState<{
    tokenId: string;
    accountId: string;
    instructions: string[];
  } | null>(null);
  const [isAssociating, setIsAssociating] = useState(false);
  const [pendingClaimId, setPendingClaimId] = useState<string | null>(null);
  const [withdrawAmount, setWithdrawAmount] = useState<string>("");
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [mgaBalance, setMgaBalance] = useState<number>(0);
  const [withdrawalHistory, setWithdrawalHistory] = useState<WithdrawalRequest[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  
  // Treasury account ID - fixed value
  const treasuryAccountId = "0.0.5876043";

  const fetchMgaBalance = async () => {
    if (!accountId) return;
    
    try {
      const response = await fetch(`/api/account/${accountId}/balance`);
      const result = await response.json();
      
      if (result && result.mgaBalance) {
        setMgaBalance(parseInt(result.mgaBalance));
      }
    } catch (error: any) {
      console.error("Error fetching MGA balance:", error);
    }
  };

  const fetchWithdrawalHistory = async () => {
    if (!accountId) return;
    
    setIsLoadingHistory(true);
    try {
      const response = await fetch(`/api/withdrawal-requests?walletAddress=${accountId}`);
      if (!response.ok) {
        throw new Error("Failed to fetch withdrawal history");
      }
      const requests = await response.json();
      setWithdrawalHistory(requests);
    } catch (error: any) {
      console.error("Error fetching withdrawal history:", error);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const checkRegistrationAndFetchClaims = async () => {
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
        setMgaClaims([]);
        setIsLoading(false);
        return;
      }

      setRegistration(regResult.registration);

      // Fetch MGA claims for this phone number
      const claimsResponse = await fetch(`/api/mga-claims/phone/${regResult.registration.phoneNumber}`);
      const claimsResult = await claimsResponse.json();

      if (claimsResult.success) {
        setMgaClaims(claimsResult.claims);
      } else {
        setMgaClaims([]);
      }
    } catch (error: any) {
      console.error("Error fetching data:", error);
      toast({
        title: "Error",
        description: "Unable to load data",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const refreshData = async () => {
    setIsRefreshing(true);
    await checkRegistrationAndFetchClaims();
    await fetchMgaBalance();
    await fetchWithdrawalHistory();
    setIsRefreshing(false);
  };

  useEffect(() => {
    checkRegistrationAndFetchClaims();
    fetchMgaBalance();
    fetchWithdrawalHistory();
  }, [accountId]);

  const claimMgaTokens = async (claimId: string) => {
    if (!accountId || !registration) {
      toast({
        title: "Error",
        description: "Wallet not connected or not registered",
        variant: "destructive",
      });
      return;
    }

    setClaimingTokenIds(prev => new Set(Array.from(prev).concat(claimId)));

    try {
      const response = await fetch("/api/mga-claims/claim", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          claimId,
          walletAddress: accountId,
        }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        toast({
          title: "Success!",
          description: result.message,
        });
        
        // Refresh data to show updated status
        await refreshData();
      } else {
        if (result.associationRequired) {
          // Store the claim ID for automatic retry after association
          setPendingClaimId(claimId);
          setAssociationInstructions({
            tokenId: result.tokenId,
            accountId: result.accountId,
            instructions: result.instructions
          });
          setAssociationDialogOpen(true);
        } else {
          throw new Error(result.error || "Claim failed");
        }
      }
    } catch (error: any) {
      console.error("Claim error:", error);
      toast({
        title: "Claim error",
        description: error.message || "Unable to claim MGA tokens",
        variant: "destructive",
      });
    } finally {
      setClaimingTokenIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(claimId);
        return newSet;
      });
    }
  };

  const updateHederaAccount = async () => {
    if (!accountId || !hederaAccountInput.trim()) return;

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

      if (response.ok && result.success) {
        toast({
          title: "Success!",
          description: "Hedera Account ID updated successfully",
        });
        setUpdateDialogOpen(false);
        setHederaAccountInput("");
        await refreshData(); // Refresh to get updated registration
      } else {
        throw new Error(result.error || "Update failed");
      }
    } catch (error: any) {
      console.error("Update error:", error);
      toast({
        title: "Update error",
        description: error.message || "Unable to update Hedera Account ID",
        variant: "destructive",
      });
    } finally {
      setIsUpdatingAccount(false);
    }
  };

  const associateToken = async () => {
    if (!walletInterface || !associationInstructions) return;

    setIsAssociating(true);

    try {
      // Try to associate the token using the wallet interface
      const transactionId = await walletInterface.associateToken(TokenId.fromString(associationInstructions.tokenId));
      
      if (transactionId) {
        toast({
          title: "Association successful!",
          description: `MGA token successfully associated! Attempting automatic claim...`,
        });
        
        // Close the dialog and try to claim automatically
        setAssociationDialogOpen(false);
        setAssociationInstructions(null);
        
        // Wait a moment for the association to be processed
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Try to claim automatically if we have a pending claim
        if (pendingClaimId) {
          await claimMgaTokens(pendingClaimId);
          setPendingClaimId(null);
        } else {
          // Refresh data to potentially retry the claim
          await refreshData();
          toast({
            title: "Association complete",
            description: "You can now claim your MGA tokens!",
          });
        }
      } else {
        throw new Error("No transaction returned");
      }
    } catch (error: any) {
      console.error("Association error:", error);
      toast({
        title: "Association error",
        description: error.message || "Unable to associate token. Please try manually.",
        variant: "destructive",
      });
    } finally {
      setIsAssociating(false);
    }
  };

  const handleWithdrawTokens = async () => {
    if (!accountId || !walletInterface || !treasuryAccountId || !withdrawAmount) {
      toast({
        title: "Error",
        description: "Please connect wallet and enter amount",
        variant: "destructive",
      });
      return;
    }

    const amount = parseInt(withdrawAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({
        title: "Error",
        description: "Please enter a valid amount",
        variant: "destructive",
      });
      return;
    }

    setIsWithdrawing(true);

    try {
      // MGA Token ID
      const mgaTokenId = TokenId.fromString("0.0.6887879");
      const treasuryAccount = AccountId.fromString(treasuryAccountId);

      // Execute transfer through wallet
      const transactionId = await walletInterface.transferFungibleToken(
        treasuryAccount,
        mgaTokenId,
        amount
      );

      if (transactionId) {
        // Create withdrawal request
        try {
          const withdrawalResponse = await fetch("/api/withdrawal-requests", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              walletAddress: accountId,
              phoneNumber: registration.phoneNumber,
              mgaAmount: amount.toString(),
              transactionId: transactionId,
            }),
          });

          if (!withdrawalResponse.ok) {
            console.error("Failed to create withdrawal request");
          }
        } catch (error) {
          console.error("Error creating withdrawal request:", error);
        }

        toast({
          title: "Success!",
          description: `Successfully sent ${amount} MGA tokens to treasury. Your withdrawal request has been submitted.`,
        });
        setWithdrawAmount("");
        await fetchMgaBalance();
        await refreshData();
      } else {
        throw new Error("Transaction was not completed");
      }
    } catch (error: any) {
      console.error("Withdrawal error:", error);
      toast({
        title: "Withdrawal failed",
        description: error.message || "Unable to complete withdrawal",
        variant: "destructive",
      });
    } finally {
      setIsWithdrawing(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary" className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          Pending
        </Badge>;
      case "claimed":
        return <Badge variant="default" className="flex items-center gap-1 bg-green-600">
          <CheckCircle className="h-3 w-3" />
          Claimed
        </Badge>;
      default:
        return <Badge variant="destructive" className="flex items-center gap-1">
          <XCircle className="h-3 w-3" />
          {status}
        </Badge>;
    }
  };

  const totalClaimableAmount = mgaClaims
    .filter(claim => claim.status === "pending")
    .reduce((sum, claim) => sum + parseInt(claim.mgaAmount), 0);

  const totalClaimedAmount = mgaClaims
    .filter(claim => claim.status === "claimed")
    .reduce((sum, claim) => sum + parseInt(claim.mgaAmount), 0);

  if (isLoading) {
    return (
      <div className="container mx-auto p-6 space-y-6">
        <div className="flex items-center justify-center p-8">
          <RefreshCw className="h-8 w-8 animate-spin" />
        </div>
      </div>
    );
  }

  if (!accountId) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="p-6 text-center">
            <Wallet className="h-12 w-12 mx-auto mb-4 text-gray-400" />
            <h3 className="text-lg font-semibold mb-2">Wallet Not Connected</h3>
            <p className="text-gray-600 mb-4">
              Please connect your wallet to view your MGA claims.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!registration) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="p-6 text-center">
            <Smartphone className="h-12 w-12 mx-auto mb-4 text-gray-400" />
            <h3 className="text-lg font-semibold mb-2">Incomplete Profile</h3>
            <p className="text-gray-600 mb-4">
              To start tokenizing mobile money, please complete your profile.
            </p>
            <Button onClick={() => setLocation('/registration')} data-testid="button-go-to-registration">
              My Profile
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Tokenized Mobile Money</h1>
          <p className="text-gray-600">
            Manage your MGA tokens linked to your number: {registration.phoneNumber}
          </p>
        </div>
        <Button 
          onClick={refreshData} 
          disabled={isRefreshing}
          variant="outline"
          data-testid="button-refresh-data"
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <Tabs defaultValue="tokenizer" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="tokenizer" data-testid="tab-tokenizer">Tokenize</TabsTrigger>
          <TabsTrigger value="claim" data-testid="tab-claim">Claim Tokens</TabsTrigger>
          <TabsTrigger value="withdraw" data-testid="tab-withdraw">Withdraw Tokens</TabsTrigger>
        </TabsList>

        {/* Onglet Tokenizer */}
        <TabsContent value="tokenizer" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Smartphone className="h-5 w-5" />
                Tokenization Numbers
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Send money to these numbers to tokenize it as MGA stablecoins
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* OrangeMoney Number */}
                <div className="rounded-lg border p-4 space-y-3 hover-elevate">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-orange-100 dark:bg-orange-950 flex items-center justify-center">
                          <Smartphone className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                        </div>
                        <span className="font-semibold text-orange-600 dark:text-orange-400">OrangeMoney</span>
                      </div>
                      <p className="text-2xl font-mono font-bold tracking-tight">+261 32 53 185 23</p>
                    </div>
                    <Badge variant="default" className="bg-green-500 hover:bg-green-600">
                      <CheckCircle className="h-3 w-3 mr-1" />
                      Available
                    </Badge>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="w-full"
                    onClick={() => {
                      navigator.clipboard.writeText('+261325318523');
                      toast({
                        title: "Number copied!",
                        description: "OrangeMoney number copied to clipboard",
                      });
                    }}
                    data-testid="button-copy-orange"
                  >
                    <Copy className="h-3 w-3 mr-2" />
                    Copy Number
                  </Button>
                </div>

                {/* Mvola Number */}
                <div className="rounded-lg border p-4 space-y-3 hover-elevate">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center">
                          <Smartphone className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        </div>
                        <span className="font-semibold text-blue-600 dark:text-blue-400">Mvola</span>
                      </div>
                      <p className="text-2xl font-mono font-bold tracking-tight">+261 34 14 862 00</p>
                    </div>
                    <Badge variant="default" className="bg-green-500 hover:bg-green-600">
                      <CheckCircle className="h-3 w-3 mr-1" />
                      Available
                    </Badge>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="w-full"
                    onClick={() => {
                      navigator.clipboard.writeText('+261341486200');
                      toast({
                        title: "Number copied!",
                        description: "Mvola number copied to clipboard",
                      });
                    }}
                    data-testid="button-copy-mvola"
                  >
                    <Copy className="h-3 w-3 mr-2" />
                    Copy Number
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* How it Works Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                How it Works
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Follow these steps to tokenize and use your mobile money
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Step 1 */}
                <div className="flex gap-4">
                  <div className="flex-shrink-0">
                    <div className="h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center">
                      <span className="text-lg font-bold text-blue-600 dark:text-blue-400">1</span>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Create an account</h3>
                    <p className="text-sm text-muted-foreground">Connect to Nia and enter your phone number.</p>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="flex gap-4">
                  <div className="flex-shrink-0">
                    <div className="h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center">
                      <span className="text-lg font-bold text-blue-600 dark:text-blue-400">2</span>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Add mobile money to Nia account</h3>
                    <p className="text-sm text-muted-foreground">Send mobile money to Nia's dedicated escrow number with your number.</p>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="flex gap-4">
                  <div className="flex-shrink-0">
                    <div className="h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center">
                      <span className="text-lg font-bold text-blue-600 dark:text-blue-400">3</span>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">The equivalent of what you sent is created on-chain</h3>
                    <p className="text-sm text-muted-foreground">Receive the equivalent of what you created on-chain by going to Claim tokens.</p>
                  </div>
                </div>

                {/* Step 4 */}
                <div className="flex gap-4">
                  <div className="flex-shrink-0">
                    <div className="h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center">
                      <span className="text-lg font-bold text-blue-600 dark:text-blue-400">4</span>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Use your tokens</h3>
                    <p className="text-sm text-muted-foreground">Transfer, provide liquidity, pay or exchange according to your needs.</p>
                  </div>
                </div>

                {/* Step 5 */}
                <div className="flex gap-4">
                  <div className="flex-shrink-0">
                    <div className="h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center">
                      <span className="text-lg font-bold text-blue-600 dark:text-blue-400">5</span>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Withdraw your tokens as needed</h3>
                    <p className="text-sm text-muted-foreground">Make a request and receive mobile money in your account.</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Onglet Réclamer les tokens */}
        <TabsContent value="claim" className="space-y-6 mt-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardContent className="p-6 text-center">
                <Coins className="h-8 w-8 mx-auto mb-2 text-blue-600" />
                <h3 className="text-2xl font-bold">{totalClaimableAmount.toLocaleString()}</h3>
                <p className="text-sm text-gray-600">MGA available</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6 text-center">
                <CheckCircle className="h-8 w-8 mx-auto mb-2 text-green-600" />
                <h3 className="text-2xl font-bold">{totalClaimedAmount.toLocaleString()}</h3>
                <p className="text-sm text-gray-600">MGA claimed</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6 text-center">
                <Wallet className="h-8 w-8 mx-auto mb-2 text-purple-600" />
                <h3 className="text-2xl font-bold">{mgaClaims.length}</h3>
                <p className="text-sm text-gray-600">Total claims</p>
              </CardContent>
            </Card>
          </div>

          {/* Account Status */}
          {!registration.hederaAccountId && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="flex items-center justify-between">
                <span>
                  Your Hedera Account ID is missing. You must add it to claim your MGA tokens.
                </span>
                <Dialog open={updateDialogOpen} onOpenChange={setUpdateDialogOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" data-testid="button-update-hedera-account">
                      <Settings className="h-3 w-3 mr-1" />
                      Update
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Update Hedera Account ID</DialogTitle>
                      <DialogDescription>
                        Enter your Hedera Account ID (format: 0.0.123456) to receive MGA tokens.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="hederaAccount">Account ID Hedera</Label>
                        <Input
                          id="hederaAccount"
                          placeholder="0.0.123456"
                          value={hederaAccountInput}
                          onChange={(e) => setHederaAccountInput(e.target.value)}
                          data-testid="input-hedera-account"
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button 
                        onClick={updateHederaAccount} 
                        disabled={isUpdatingAccount || !hederaAccountInput.trim()}
                        data-testid="button-save-hedera-account"
                      >
                        {isUpdatingAccount ? (
                          <>
                            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                            Updating...
                          </>
                        ) : (
                          "Save"
                        )}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </AlertDescription>
            </Alert>
          )}

          {/* MGA Claims */}
          {mgaClaims.length > 0 ? (
            <div className="space-y-3">
              <h2 className="text-xl font-semibold mb-4">Your MGA Claims</h2>
              
              {/* Header */}
              <div className="grid grid-cols-12 gap-3 px-4 py-3 bg-muted/50 rounded-lg">
                <div className="col-span-3">
                  <p className="text-sm font-medium text-muted-foreground">Amount</p>
                </div>
                <div className="col-span-2">
                  <p className="text-sm font-medium text-muted-foreground">Status</p>
                </div>
                <div className="col-span-2">
                  <p className="text-sm font-medium text-muted-foreground">Date</p>
                </div>
                <div className="col-span-3">
                  <p className="text-sm font-medium text-muted-foreground">Transaction</p>
                </div>
                <div className="col-span-2">
                  <p className="text-sm font-medium text-muted-foreground">Action</p>
                </div>
              </div>

              {/* Claims */}
              {mgaClaims.map((claim) => (
                <Card key={claim.id} className="hover-elevate">
                  <CardContent className="p-4">
                    <div className="grid grid-cols-12 gap-3 items-center">
                      {/* Amount */}
                      <div className="col-span-3 flex items-center gap-2">
                        <Coins className="h-5 w-5 text-blue-600 flex-shrink-0" />
                        <p className="font-bold text-base">{parseInt(claim.mgaAmount).toLocaleString()} MGA</p>
                      </div>

                      {/* Status */}
                      <div className="col-span-2">
                        {getStatusBadge(claim.status)}
                      </div>

                      {/* Date */}
                      <div className="col-span-2">
                        <p className="text-sm font-medium">{new Date(claim.createdAt).toLocaleDateString()}</p>
                      </div>

                      {/* Transaction */}
                      <div className="col-span-3 min-w-0">
                        {claim.transactionId ? (
                          <a 
                            href={`https://hashscan.io/testnet/transaction/${claim.transactionId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:text-blue-800 flex items-center gap-1 text-xs font-mono"
                            data-testid={`link-transaction-${claim.id}`}
                          >
                            <span className="truncate">{claim.transactionId}</span>
                            <ExternalLink className="h-3 w-3 flex-shrink-0" />
                          </a>
                        ) : (
                          <p className="text-sm text-muted-foreground">-</p>
                        )}
                      </div>

                      {/* Action */}
                      <div className="col-span-2 flex justify-end">
                        {claim.status === "pending" && registration.hederaAccountId && (
                          <Button
                            size="sm"
                            onClick={() => claimMgaTokens(claim.id)}
                            disabled={claimingTokenIds.has(claim.id)}
                            data-testid={`button-claim-${claim.id}`}
                          >
                            {claimingTokenIds.has(claim.id) ? (
                              <>
                                <RefreshCw className="h-3 w-3 mr-2 animate-spin" />
                                Claiming...
                              </>
                            ) : (
                              <>
                                <Coins className="h-3 w-3 mr-2" />
                                Claim
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="p-6 text-center">
                <Coins className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                <h3 className="text-lg font-semibold mb-2">No MGA claims</h3>
                <p className="text-gray-600">
                  You don't have any MGA claims associated with your phone number yet.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Onglet Withdraw Tokens */}
        <TabsContent value="withdraw" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowDownToLine className="h-5 w-5" />
                Withdraw Tokens
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Send your MGA tokens to the treasury account to convert them back to mobile money
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Treasury Account Info */}
              <div className="rounded-lg border p-4 bg-muted/50 space-y-2">
                <p className="text-sm font-medium text-muted-foreground">Treasury Account</p>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-sm font-bold">{treasuryAccountId || "Loading..."}</p>
                  {treasuryAccountId && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(treasuryAccountId);
                        toast({
                          title: "Copied!",
                          description: "Treasury account ID copied to clipboard",
                        });
                      }}
                      data-testid="button-copy-treasury"
                    >
                      <Copy className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              </div>

              {/* Withdrawal Form */}
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label htmlFor="withdraw-amount">Amount (MGA)</Label>
                    <p className="text-xs text-muted-foreground">
                      Available: <span className="font-bold">{mgaBalance.toLocaleString()} MGA</span>
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Input
                      id="withdraw-amount"
                      type="number"
                      placeholder="Enter amount in MGA"
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      disabled={isWithdrawing}
                      data-testid="input-withdraw-amount"
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="default"
                      onClick={() => setWithdrawAmount(mgaBalance.toString())}
                      disabled={isWithdrawing || mgaBalance === 0}
                      data-testid="button-max-amount"
                    >
                      MAX
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    This will send your tokens to the treasury for conversion
                  </p>
                </div>

                <Button
                  onClick={handleWithdrawTokens}
                  disabled={isWithdrawing || !withdrawAmount || !walletInterface}
                  className="w-full"
                  data-testid="button-withdraw-submit"
                >
                  {isWithdrawing ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <ArrowDownToLine className="h-4 w-4 mr-2" />
                      Withdraw {withdrawAmount ? parseInt(withdrawAmount).toLocaleString() : ""} MGA
                    </>
                  )}
                </Button>
              </div>

              {/* Information Alert */}
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <p className="font-medium mb-2">How withdrawals work:</p>
                  <ul className="list-disc list-inside space-y-1 text-sm">
                    <li>Your wallet will open to validate the transaction</li>
                    <li>Tokens will be sent to the treasury account</li>
                    <li>Mobile money will be sent to your registered phone number</li>
                    <li>Processing may take a few minutes</li>
                  </ul>
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>

          {/* Withdrawal History */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="h-5 w-5" />
                  Withdrawal History
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={fetchWithdrawalHistory}
                  disabled={isLoadingHistory}
                  data-testid="button-refresh-withdrawal-history"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingHistory ? 'animate-spin' : ''}`} />
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingHistory ? (
                <div className="flex justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : withdrawalHistory.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No withdrawal history yet
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table data-testid="table-withdrawal-history">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Transaction ID</TableHead>
                        <TableHead>Blockchain</TableHead>
                        <TableHead>Mobile Money</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {withdrawalHistory.map((withdrawal) => (
                        <TableRow key={withdrawal.id} data-testid={`row-withdrawal-history-${withdrawal.id}`}>
                          <TableCell data-testid={`text-date-${withdrawal.id}`}>
                            {new Date(withdrawal.createdAt).toLocaleString('en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </TableCell>
                          <TableCell data-testid={`text-amount-${withdrawal.id}`}>
                            <span className="font-medium">{parseFloat(withdrawal.mgaAmount).toLocaleString()} MGA</span>
                          </TableCell>
                          <TableCell data-testid={`text-transaction-${withdrawal.id}`}>
                            <div className="flex items-center gap-2">
                              <code className="text-xs bg-muted px-2 py-1 rounded">
                                {withdrawal.transactionId.substring(0, 15)}...
                              </code>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => window.open(`https://hashscan.io/testnet/transaction/${withdrawal.transactionId}`, '_blank')}
                                data-testid={`button-explorer-${withdrawal.id}`}
                              >
                                <ExternalLink className="w-3 h-3" />
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell data-testid={`text-blockchain-status-${withdrawal.id}`}>
                            <Badge variant="default">
                              <CheckCircle className="w-3 h-3 mr-1" />
                              Success
                            </Badge>
                          </TableCell>
                          <TableCell data-testid={`text-status-${withdrawal.id}`}>
                            <Badge 
                              variant={withdrawal.status === 'completed' ? 'default' : 'secondary'}
                            >
                              {withdrawal.status === 'completed' ? (
                                <>
                                  <CheckCircle className="w-3 h-3 mr-1" />
                                  Sent
                                </>
                              ) : (
                                <>
                                  <Clock className="w-3 h-3 mr-1" />
                                  Pending
                                </>
                              )}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Association Dialog */}
      <Dialog open={associationDialogOpen} onOpenChange={setAssociationDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>MGA Token Association</DialogTitle>
            <DialogDescription>
              {pendingClaimId ? 
                "Association required before claiming your tokens. Once association is complete, the claim will happen automatically." : 
                "To claim your MGA tokens, you must first associate the token with your Hedera account."
              }
            </DialogDescription>
          </DialogHeader>
          
          {associationInstructions && (
            <div className="space-y-4">
              <Alert>
                <Coins className="h-4 w-4" />
                <AlertDescription>
                  <div className="grid grid-cols-1 gap-2">
                    <div>
                      <span className="font-medium">Token MGA:</span> <code className="font-mono">{associationInstructions.tokenId}</code>
                    </div>
                    <div>
                      <span className="font-medium">Your account:</span> <code className="font-mono">{associationInstructions.accountId}</code>
                    </div>
                  </div>
                </AlertDescription>
              </Alert>

              <div className="space-y-3">
                <h4 className="font-medium text-center">Choose your method:</h4>
                
                <div className="grid grid-cols-1 gap-3">
                  {/* Association automatique */}
                  <Card className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h5 className="font-medium text-green-700">Automatic Association</h5>
                        <p className="text-sm text-gray-600">Uses your connected wallet</p>
                      </div>
                      <Button 
                        onClick={associateToken}
                        disabled={isAssociating || !walletInterface}
                        data-testid="button-auto-associate"
                      >
                        {isAssociating ? (
                          <>
                            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                            {pendingClaimId ? "Association & Claim..." : "Association..."}
                          </>
                        ) : (
                          <>
                            <Wallet className="h-4 w-4 mr-2" />
                            {pendingClaimId ? "Associate & Claim" : "Associate"}
                          </>
                        )}
                      </Button>
                    </div>
                  </Card>

                  {/* Association manuelle */}
                  <Card className="p-4">
                    <div>
                      <h5 className="font-medium text-blue-700 mb-2">Manual Association</h5>
                      <p className="text-sm text-gray-600 mb-3">If automatic association doesn't work:</p>
                      <ol className="list-decimal list-inside space-y-1 text-sm text-gray-700">
                        {associationInstructions.instructions.map((instruction, index) => (
                          <li key={index}>{instruction}</li>
                        ))}
                      </ol>
                    </div>
                  </Card>
                </div>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setAssociationDialogOpen(false)} 
              data-testid="button-close-association-dialog"
            >
              Cancel
            </Button>
            <Button 
              onClick={() => {
                setAssociationDialogOpen(false);
                toast({
                  title: "Association pending",
                  description: "Once association is complete, try claiming your MGA tokens again.",
                });
              }}
              data-testid="button-done-association"
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}