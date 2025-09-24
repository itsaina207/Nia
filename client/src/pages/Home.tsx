import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { Coins, Shield, Wallet, BarChart3, Users, TrendingUp } from "lucide-react";

export default function Home() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center mb-16">
          <h1 className="text-5xl font-bold text-gray-900 dark:text-white mb-4">
            Welcome to Nia
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
            MGA Stablecoin Platform on Hedera - Choose your role to get started
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {/* Depositor Card */}
          <Card className="group hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-2 border-2 hover:border-blue-500">
            <CardHeader className="text-center pb-4">
              <div className="w-20 h-20 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:bg-blue-500 transition-colors duration-300">
                <Wallet className="w-10 h-10 text-blue-600 dark:text-blue-400 group-hover:text-white" />
              </div>
              <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">
                I am a Depositor
              </CardTitle>
            </CardHeader>
            <CardContent className="text-center space-y-6">
              <p className="text-gray-600 dark:text-gray-300 text-lg">
                I want to deposit Mobile Money and earn LP tokens in return
              </p>
              
              <div className="space-y-3 text-sm text-gray-500 dark:text-gray-400">
                <div className="flex items-center justify-center gap-2">
                  <Coins className="w-4 h-4" />
                  <span>Deposit Mobile Money</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  <span>Earn LP tokens</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <BarChart3 className="w-4 h-4" />
                  <span>Track my investments</span>
                </div>
              </div>

              <Button 
                onClick={() => setLocation('/registration')}
                className="w-full py-3 text-lg font-semibold bg-blue-600 hover:bg-blue-700"
                data-testid="button-depositor"
              >
                Start as Depositor
              </Button>
            </CardContent>
          </Card>

          {/* Admin Card */}
          <Card className="group hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-2 border-2 hover:border-purple-500">
            <CardHeader className="text-center pb-4">
              <div className="w-20 h-20 bg-purple-100 dark:bg-purple-900 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:bg-purple-500 transition-colors duration-300">
                <Shield className="w-10 h-10 text-purple-600 dark:text-purple-400 group-hover:text-white" />
              </div>
              <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">
                I am an Admin
              </CardTitle>
            </CardHeader>
            <CardContent className="text-center space-y-6">
              <p className="text-gray-600 dark:text-gray-300 text-lg">
                I want to manage the stablecoin and view system logs
              </p>
              
              <div className="space-y-3 text-sm text-gray-500 dark:text-gray-400">
                <div className="flex items-center justify-center gap-2">
                  <Coins className="w-4 h-4" />
                  <span>Manage MGA tokens</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <Users className="w-4 h-4" />
                  <span>Administer LP tokens</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <BarChart3 className="w-4 h-4" />
                  <span>View logs and stats</span>
                </div>
              </div>

              <Button 
                onClick={() => setLocation('/admin/login')}
                className="w-full py-3 text-lg font-semibold bg-purple-600 hover:bg-purple-700"
                data-testid="button-admin"
              >
                Access Administration
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Footer Info */}
        <div className="text-center mt-16 text-gray-500 dark:text-gray-400">
          <p className="text-sm">
            🔗 Built on Hedera Testnet • 🔒 Secured by blockchain
          </p>
        </div>
      </div>
    </div>
  );
}