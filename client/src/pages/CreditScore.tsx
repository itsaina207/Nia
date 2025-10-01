import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, Clock, User, MessageSquare, RefreshCw } from "lucide-react";

interface CreditScore {
  id: string;
  sender: string;
  date: string;
  time: string;
  message: string;
  type?: string | null;
  amount?: number | null;
  createdAt: string;
}

interface CreditScoresResponse {
  success: boolean;
  creditScores: CreditScore[];
}

export default function CreditScore() {
  const { toast } = useToast();

  const { data: creditScoresResponse, isLoading, error, refetch } = useQuery<CreditScoresResponse>({
    queryKey: ["/api/credit-scores"],
  });

  const creditScores = creditScoresResponse?.creditScores || [];

  const handleRefresh = async () => {
    try {
      await refetch();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to refresh credit scores",
        variant: "destructive",
      });
    }
  };

  if (error) {
    toast({
      title: "Error",
      description: "Failed to load credit scores",
      variant: "destructive",
    });
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  // Get badge variant for transaction type
  const getTypeBadgeVariant = (type?: string | null) => {
    if (!type) return "secondary";
    switch (type) {
      case "INCOMING":
        return "default";
      case "OUTGOING":
        return "destructive";
      case "MERCHANT":
        return "secondary";
      default:
        return "secondary";
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-bold">Credit Score</h1>
          </div>
          <Button
            onClick={handleRefresh}
            disabled={isLoading}
            variant="outline"
            size="sm"
            data-testid="button-refresh"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        {/* Stats Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-primary" data-testid="text-total-scores">
                  {creditScores.length}
                </div>
                <div className="text-sm text-muted-foreground">Total Entries</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600" data-testid="text-unique-senders">
                  {new Set(creditScores.map((cs: CreditScore) => cs.sender)).size}
                </div>
                <div className="text-sm text-muted-foreground">Unique Senders</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Credit Scores List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              Entries History
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                <p className="mt-2 text-muted-foreground">Loading entries...</p>
              </div>
            ) : creditScores.length === 0 ? (
              <div className="text-center py-8">
                <TrendingUp className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No entries recorded</p>
              </div>
            ) : (
              <div className="space-y-4">
                {creditScores.map((creditScore: CreditScore) => (
                  <Card
                    key={creditScore.id}
                    className="hover-elevate"
                    data-testid={`credit-score-entry-${creditScore.id}`}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-muted-foreground" />
                          <div>
                            <p className="font-medium" data-testid={`text-sender-${creditScore.id}`}>
                              {creditScore.sender}
                            </p>
                            <p className="text-xs text-muted-foreground">Sender</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {creditScore.type && (
                            <Badge 
                              variant={getTypeBadgeVariant(creditScore.type)}
                              data-testid={`badge-type-${creditScore.id}`}
                            >
                              {creditScore.type}
                            </Badge>
                          )}
                          {creditScore.amount !== null && creditScore.amount !== undefined && creditScore.amount > 0 && (
                            <Badge variant="secondary" data-testid={`badge-amount-${creditScore.id}`}>
                              {creditScore.amount.toLocaleString()} AR
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {/* Dates */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-muted-foreground" />
                          <div>
                            <p className="text-sm" data-testid={`text-original-datetime-${creditScore.id}`}>
                              {creditScore.date} {creditScore.time}
                            </p>
                            <p className="text-xs text-muted-foreground">Original Date</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-muted-foreground" />
                          <div>
                            <p className="text-sm" data-testid={`text-created-${creditScore.id}`}>
                              {formatDate(creditScore.createdAt)}
                            </p>
                            <p className="text-xs text-muted-foreground">Received On</p>
                          </div>
                        </div>
                      </div>

                      {/* Message */}
                      <div className="bg-muted/50 rounded-lg p-3">
                        <div className="flex gap-2">
                          <MessageSquare className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-1" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm break-words" data-testid={`text-message-${creditScore.id}`}>
                              {creditScore.message}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">Message</p>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
