import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ArrowDownToLine, RefreshCw, ExternalLink } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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

export default function WithdrawalRequests() {
  const { toast } = useToast();
  const [withdrawalRequests, setWithdrawalRequests] = useState<WithdrawalRequest[]>([]);
  const [isLoadingWithdrawals, setIsLoadingWithdrawals] = useState(true);
  const [completingWithdrawal, setCompletingWithdrawal] = useState<string | null>(null);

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

  useEffect(() => {
    fetchWithdrawalRequests();
  }, []);

  const pendingRequests = withdrawalRequests.filter(r => r.status === 'pending');
  const completedRequests = withdrawalRequests.filter(r => r.status === 'completed');

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col items-center space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center gap-2">
            <ArrowDownToLine className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-bold">Demandes de Retrait</h1>
          </div>
          <p className="text-muted-foreground">
            Gérez les demandes de conversion des tokens MGA en mobile money
          </p>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full max-w-4xl">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{withdrawalRequests.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">En attente</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{pendingRequests.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Complétées</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{completedRequests.length}</div>
            </CardContent>
          </Card>
        </div>

        {/* Pending Requests */}
        {pendingRequests.length > 0 && (
          <Card className="w-full max-w-6xl">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span>Demandes en Attente</span>
                  <Badge variant="secondary">{pendingRequests.length}</Badge>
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
              <Table data-testid="table-withdrawals-pending">
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Wallet</TableHead>
                    <TableHead>Téléphone</TableHead>
                    <TableHead>Montant</TableHead>
                    <TableHead>Transaction ID</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingRequests.map((request) => (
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
                        <span className="font-medium">{request.phoneNumber}</span>
                      </TableCell>
                      <TableCell data-testid={`text-amount-${request.id}`}>
                        <span className="font-bold text-lg">{parseFloat(request.mgaAmount).toLocaleString()} MGA</span>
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
                      <TableCell>
                        <Button
                          size="sm"
                          onClick={() => completeWithdrawal(request.id)}
                          disabled={completingWithdrawal === request.id}
                          data-testid={`button-complete-${request.id}`}
                        >
                          {completingWithdrawal === request.id ? (
                            <>
                              <RefreshCw className="w-3 h-3 mr-2 animate-spin" />
                              Traitement...
                            </>
                          ) : (
                            "Marquer comme Complété"
                          )}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* All Requests (History) */}
        <Card className="w-full max-w-6xl">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Historique Complet</span>
              <Button
                size="icon"
                variant="ghost"
                onClick={fetchWithdrawalRequests}
                disabled={isLoadingWithdrawals}
                data-testid="button-refresh-history"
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
              <Table data-testid="table-withdrawals-all">
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Wallet</TableHead>
                    <TableHead>Téléphone</TableHead>
                    <TableHead>Montant</TableHead>
                    <TableHead>Transaction ID</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Complété le</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {withdrawalRequests.map((request) => (
                    <TableRow key={request.id} data-testid={`row-withdrawal-history-${request.id}`}>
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
                            data-testid={`button-explorer-history-${request.id}`}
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
                      <TableCell data-testid={`text-completed-${request.id}`}>
                        {request.completedAt ? new Date(request.completedAt).toLocaleString('fr-FR') : '-'}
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
