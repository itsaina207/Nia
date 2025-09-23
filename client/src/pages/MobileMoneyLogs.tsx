import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Smartphone, Clock, CreditCard, Hash, RefreshCw, ExternalLink } from "lucide-react";

interface PaymentLog {
  id: string;
  phone: string;
  amount: number;
  tokensMinted: number;
  transactionId: string;
  createdAt: string;
}

export default function MobileMoneyLogs() {
  const { toast } = useToast();
  const [logs, setLogs] = useState<PaymentLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchLogs = async (isRefresh = false) => {
    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const response = await fetch("/api/payment-logs");
      
      if (!response.ok) {
        throw new Error("Failed to fetch logs");
      }
      
      const result = await response.json();
      
      if (result.success) {
        setLogs(result.logs);
      } else {
        throw new Error("Failed to load logs");
      }
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de charger les logs",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLogs();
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

  // Helper function to get explorer URL for transaction
  const getExplorerUrl = (transactionId: string) => {
    return `https://hashscan.io/testnet/transaction/${transactionId}`;
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-bold">Mobile Money Logs</h1>
          </div>
          <Button
            onClick={() => fetchLogs(true)}
            disabled={isRefreshing}
            variant="outline"
            size="sm"
            data-testid="button-refresh"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
            Actualiser
          </Button>
        </div>

        {/* Stats Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Résumé</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-primary" data-testid="text-total-transactions">
                  {logs.length}
                </div>
                <div className="text-sm text-muted-foreground">Transactions totales</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600" data-testid="text-total-amount">
                  {logs.reduce((sum, log) => sum + log.amount, 0).toLocaleString()}
                </div>
                <div className="text-sm text-muted-foreground">Montant total</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600" data-testid="text-total-tokens">
                  {logs.reduce((sum, log) => sum + log.tokensMinted, 0).toLocaleString()}
                </div>
                <div className="text-sm text-muted-foreground">Tokens MGA créés</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Logs List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Historique des paiements
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                <p className="mt-2 text-muted-foreground">Chargement des logs...</p>
              </div>
            ) : logs.length === 0 ? (
              <div className="text-center py-8">
                <Smartphone className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">Aucun paiement enregistré</p>
              </div>
            ) : (
              <div className="space-y-4">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
                    data-testid={`log-entry-${log.id}`}
                  >
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                      {/* Phone */}
                      <div className="flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium" data-testid={`text-phone-${log.id}`}>
                            {log.phone}
                          </p>
                          <p className="text-xs text-muted-foreground">Téléphone</p>
                        </div>
                      </div>

                      {/* Amount */}
                      <div className="flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium text-green-600" data-testid={`text-amount-${log.id}`}>
                            {log.amount.toLocaleString()}
                          </p>
                          <p className="text-xs text-muted-foreground">Montant</p>
                        </div>
                      </div>

                      {/* Tokens */}
                      <div className="flex items-center gap-2">
                        <div>
                          <Badge variant="secondary" data-testid={`text-tokens-${log.id}`}>
                            {log.tokensMinted.toLocaleString()} MGA
                          </Badge>
                          <p className="text-xs text-muted-foreground mt-1">Tokens créés</p>
                        </div>
                      </div>

                      {/* Date */}
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm" data-testid={`text-date-${log.id}`}>
                            {formatDate(log.createdAt)}
                          </p>
                          <p className="text-xs text-muted-foreground">Date</p>
                        </div>
                      </div>

                      {/* Explorer Link */}
                      <div className="flex items-center gap-2">
                        <ExternalLink className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => window.open(getExplorerUrl(log.transactionId), '_blank')}
                            data-testid={`button-explorer-${log.id}`}
                            className="h-8 text-xs"
                          >
                            Voir Preuve
                          </Button>
                          <p className="text-xs text-muted-foreground mt-1">Transaction</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}