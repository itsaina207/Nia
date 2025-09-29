import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { TrendingUp, Clock, User, MessageSquare, RefreshCw, BarChart } from "lucide-react";
import ClassificationBadge from "@/components/ClassificationBadge";

interface CreditScore {
  id: string;
  sender: string;
  date: string;
  time: string;
  message: string;
  createdAt: string;
  // Classification fields
  category?: string | null;
  subcategory?: string | null;
  isFinancial?: boolean | null;
  creditScore?: number | null;
  extractedData?: string | null;
}

interface CreditScoresResponse {
  success: boolean;
  creditScores: CreditScore[];
}

export default function CreditScore() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: creditScoresResponse, isLoading, error, refetch } = useQuery<CreditScoresResponse>({
    queryKey: ["/api/credit-scores"],
  });

  const creditScores = creditScoresResponse?.creditScores || [];

  const handleRefresh = async () => {
    try {
      await refetch();
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de rafraîchir les credit scores",
        variant: "destructive",
      });
    }
  };

  if (error) {
    toast({
      title: "Erreur",
      description: "Impossible de charger les credit scores",
      variant: "destructive",
    });
  }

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

  // Extract score from message if it contains a numeric score
  const extractScore = (message: string) => {
    const scoreMatch = message.match(/(\d{2,3})[\s/]*(\d{2,3})?/);
    if (scoreMatch) {
      const score = parseInt(scoreMatch[1]);
      const maxScore = scoreMatch[2] ? parseInt(scoreMatch[2]) : 900;
      return { score, maxScore };
    }
    return null;
  };

  // Get score badge variant based on score
  const getScoreBadgeVariant = (score: number, maxScore: number = 900) => {
    const percentage = (score / maxScore) * 100;
    if (percentage >= 80) return "default"; // High score - green
    if (percentage >= 60) return "secondary"; // Medium score - yellow 
    return "destructive"; // Low score - red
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
                <div className="text-2xl font-bold text-primary" data-testid="text-total-scores">
                  {creditScores.length}
                </div>
                <div className="text-sm text-muted-foreground">Évaluations totales</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600" data-testid="text-unique-senders">
                  {new Set(creditScores.map((cs: CreditScore) => cs.sender)).size}
                </div>
                <div className="text-sm text-muted-foreground">Utilisateurs uniques</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600" data-testid="text-avg-score">
                  {creditScores.length > 0 ? (
                    (() => {
                      const scores = creditScores
                        .map((cs: CreditScore) => extractScore(cs.message))
                        .filter((s: any) => s !== null)
                        .map((s: any) => s!.score);
                      return scores.length > 0 
                        ? Math.round(scores.reduce((sum: number, score: number) => sum + score, 0) / scores.length)
                        : 'N/A';
                    })()
                  ) : 'N/A'}
                </div>
                <div className="text-sm text-muted-foreground">Score moyen</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Credit Scores List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart className="w-5 h-5" />
              Historique des évaluations
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                <p className="mt-2 text-muted-foreground">Chargement des credit scores...</p>
              </div>
            ) : creditScores.length === 0 ? (
              <div className="text-center py-8">
                <TrendingUp className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">Aucune évaluation enregistrée</p>
              </div>
            ) : (
              <div className="space-y-4">
                {creditScores.map((creditScore: CreditScore) => {
                  const scoreData = extractScore(creditScore.message);
                  return (
                    <div
                      key={creditScore.id}
                      className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
                      data-testid={`credit-score-entry-${creditScore.id}`}
                    >
                      <div className="space-y-3">
                        {/* Top row: Sender and Classification */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <User className="w-4 h-4 text-muted-foreground" />
                            <div>
                              <p className="font-medium" data-testid={`text-sender-${creditScore.id}`}>
                                {creditScore.sender}
                              </p>
                              <p className="text-xs text-muted-foreground">Utilisateur</p>
                            </div>
                          </div>
                          <div>
                            <ClassificationBadge
                              category={creditScore.category ?? null}
                              subcategory={creditScore.subcategory ?? null}
                              isFinancial={creditScore.isFinancial ?? null}
                              creditScore={creditScore.creditScore ?? null}
                              size="sm"
                            />
                          </div>
                        </div>

                        {/* Middle row: Dates and Data */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-muted-foreground" />
                            <div>
                              <p className="text-sm" data-testid={`text-original-datetime-${creditScore.id}`}>
                                {creditScore.date} {creditScore.time}
                              </p>
                              <p className="text-xs text-muted-foreground">Date évaluation</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-muted-foreground" />
                            <div>
                              <p className="text-sm" data-testid={`text-created-${creditScore.id}`}>
                                {formatDate(creditScore.createdAt)}
                              </p>
                              <p className="text-xs text-muted-foreground">Reçu le</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <BarChart className="w-4 h-4 text-muted-foreground" />
                            <div>
                              {creditScore.extractedData && (() => {
                                try {
                                  const data = JSON.parse(creditScore.extractedData);
                                  const amount = data.amount;
                                  const balance = data.balance;
                                  return (
                                    <div className="text-sm">
                                      {amount && <p className="truncate">Montant: {amount} AR</p>}
                                      {balance && <p className="truncate">Solde: {balance} AR</p>}
                                    </div>
                                  );
                                } catch {
                                  return <p className="text-sm text-muted-foreground">-</p>;
                                }
                              })()}
                              <p className="text-xs text-muted-foreground">Données</p>
                            </div>
                          </div>
                        </div>

                        {/* Bottom row: Message */}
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
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}