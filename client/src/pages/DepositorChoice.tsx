import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocation } from "wouter";
import { CheckCircle, LogIn, UserPlus, ArrowLeft, Wallet, Phone, TrendingUp } from "lucide-react";

export default function DepositorChoice() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center mb-16">
          <Button
            variant="ghost"
            onClick={() => setLocation('/')}
            className="mb-8 text-gray-600 hover:text-gray-800"
            data-testid="button-back-home"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Home
          </Button>
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
            Depositor Portal
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
            Choose your account status to continue
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {/* Existing Account Card */}
          <Card className="group hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-2 border-2 hover:border-green-500">
            <CardHeader className="text-center pb-4">
              <div className="w-20 h-20 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:bg-green-500 transition-colors duration-300">
                <LogIn className="w-10 h-10 text-green-600 dark:text-green-400 group-hover:text-white" />
              </div>
              <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">
                I have an existing account
              </CardTitle>
            </CardHeader>
            <CardContent className="text-center space-y-6">
              <p className="text-gray-600 dark:text-gray-300 text-lg">
                I already deposited Mobile Money and want to claim my MGA tokens
              </p>
              
              <div className="space-y-3 text-sm text-gray-500 dark:text-gray-400">
                <div className="flex items-center justify-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>Connect my wallet</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>View my MGA tokens</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>Claim pending tokens</span>
                </div>
              </div>

              <Button 
                onClick={() => setLocation('/claim-mga-tokens')}
                className="w-full py-3 text-lg font-semibold bg-green-600 hover:bg-green-700"
                data-testid="button-existing-account"
              >
                Access My Account
              </Button>
            </CardContent>
          </Card>

          {/* New Account Card */}
          <Card className="group hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-2 border-2 hover:border-blue-500">
            <CardHeader className="text-center pb-4">
              <div className="w-20 h-20 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:bg-blue-500 transition-colors duration-300">
                <UserPlus className="w-10 h-10 text-blue-600 dark:text-blue-400 group-hover:text-white" />
              </div>
              <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">
                I want to create an account
              </CardTitle>
            </CardHeader>
            <CardContent className="text-center space-y-6">
              <p className="text-gray-600 dark:text-gray-300 text-lg">
                I want to register for the first time and start earning MGA tokens
              </p>
              
              <div className="space-y-3 text-sm text-gray-500 dark:text-gray-400">
                <div className="flex items-center justify-center gap-2">
                  <Wallet className="w-4 h-4" />
                  <span>Connect wallet</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <Phone className="w-4 h-4" />
                  <span>Register phone number</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <UserPlus className="w-4 h-4" />
                  <span>Complete registration</span>
                </div>
              </div>

              <Button 
                onClick={() => setLocation('/registration')}
                className="w-full py-3 text-lg font-semibold bg-blue-600 hover:bg-blue-700"
                data-testid="button-create-account"
              >
                Start Registration
              </Button>
            </CardContent>
          </Card>

          {/* Credit Score Card */}
          <Card className="group hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-2 border-2 hover:border-purple-500">
            <CardHeader className="text-center pb-4">
              <div className="w-20 h-20 bg-purple-100 dark:bg-purple-900 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:bg-purple-500 transition-colors duration-300">
                <TrendingUp className="w-10 h-10 text-purple-600 dark:text-purple-400 group-hover:text-white" />
              </div>
              <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">
                Mon Credit Score
              </CardTitle>
            </CardHeader>
            <CardContent className="text-center space-y-6">
              <p className="text-gray-600 dark:text-gray-300 text-lg">
                Consultez votre historique d'évaluations de crédit et votre score
              </p>
              
              <div className="space-y-3 text-sm text-gray-500 dark:text-gray-400">
                <div className="flex items-center justify-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  <span>Voir mon score de crédit</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>Historique des évaluations</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>Statistiques détaillées</span>
                </div>
              </div>

              <Button 
                onClick={() => setLocation('/depositor/credit-score')}
                className="w-full py-3 text-lg font-semibold bg-purple-600 hover:bg-purple-700"
                data-testid="button-credit-score"
              >
                Voir mon Credit Score
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Footer Info */}
        <div className="text-center mt-16 text-gray-500 dark:text-gray-400">
          <p className="text-sm">
            💰 Deposit Mobile Money • 🪙 Earn MGA tokens • 📊 Track your investments
          </p>
        </div>
      </div>
    </div>
  );
}