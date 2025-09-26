import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, Clock, User, MessageSquare, RefreshCw, BarChart, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";

interface CreditScore {
  id: string;
  sender: string;
  date: string;
  time: string;
  message: string;
  createdAt: string;
}

interface CreditScoresResponse {
  success: boolean;
  creditScores: CreditScore[];
}

export default function DepositorCreditScore() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();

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
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Extract score from message if available
  const extractScore = (message: string) => {
    const scoreMatch = message.match(/Score:\s*(\d+)(?:\/(\d+))?/i);
    if (scoreMatch) {
      const score = parseInt(scoreMatch[1]);
      const maxScore = scoreMatch[2] ? parseInt(scoreMatch[2]) : 1000;
      return { score, maxScore };
    }
    return null;
  };

  const getScoreBadgeColor = (score: number, maxScore: number = 1000) => {
    const percentage = (score / maxScore) * 100;
    if (percentage >= 80) return "bg-green-500";
    if (percentage >= 60) return "bg-yellow-500";
    return "bg-red-500";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                onClick={() => setLocation('/depositor')}
                className="text-gray-600 hover:text-gray-800"
                data-testid="button-back-depositor"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Retour
              </Button>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-8 h-8 text-primary" />
                <h1 className="text-3xl font-bold">Mon Credit Score</h1>
              </div>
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
              <CardTitle className="flex items-center gap-2">
                <BarChart className="w-5 h-5" />
                Résumé des évaluations
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600" data-testid="text-total-evaluations">
                    {creditScores.length}
                  </div>
                  <div className="text-sm text-muted-foreground">Évaluations totales</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600" data-testid="text-unique-senders">
                    {new Set(creditScores.map((cs: CreditScore) => cs.sender)).size}
                  </div>
                  <div className="text-sm text-muted-foreground">Numéros uniques</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600" data-testid="text-avg-score">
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
                <MessageSquare className="w-5 h-5" />
                Historique des évaluations
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" />
                  <p className="text-muted-foreground">Chargement des credit scores...</p>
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
                        className="border rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                        data-testid={`credit-score-${creditScore.id}`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <User className="w-4 h-4 text-muted-foreground" />
                              <span className="font-medium" data-testid="text-sender">
                                {creditScore.sender}
                              </span>
                              <Clock className="w-4 h-4 text-muted-foreground" />
                              <span className="text-sm text-muted-foreground" data-testid="text-datetime">
                                {creditScore.date} à {creditScore.time}
                              </span>
                              {scoreData && (
                                <Badge 
                                  className={`${getScoreBadgeColor(scoreData.score, scoreData.maxScore)} text-white`}
                                  data-testid="badge-score"
                                >
                                  {scoreData.score}/{scoreData.maxScore}
                                </Badge>
                              )}
                            </div>
                            <p className="text-gray-700 dark:text-gray-300" data-testid="text-message">
                              {creditScore.message}
                            </p>
                          </div>
                          <div className="text-xs text-muted-foreground" data-testid="text-created-at">
                            {formatDate(creditScore.createdAt)}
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
    </div>
  );
}