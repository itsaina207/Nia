import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { ArrowRight, Coins, TrendingUp, Shield, Users, Globe } from "lucide-react";
import { useState } from "react";
import { WalletSelectionDialog } from "@/components/WalletSelectionDialog";

export default function Home() {
  const [, setLocation] = useLocation();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      {/* Hero Section */}
      <section className="pt-20 pb-32 px-4">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center space-y-8">
            <h1 className="text-6xl md:text-7xl lg:text-8xl font-bold text-gray-900 dark:text-white leading-tight">
              Nia
            </h1>
            <p className="text-2xl md:text-3xl lg:text-4xl font-medium text-gray-700 dark:text-gray-300 max-w-4xl mx-auto leading-relaxed">
              Bring liquidity on-chain, cash out locally.
            </p>
            <p className="text-lg md:text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto leading-relaxed mt-6">
              Nia enables representing mobile money on blockchain to allow cost-effective transfers, provide liquidity, make payments, and exchange with other stablecoins for withdrawals.
            </p>
            
            {/* CTA Button with Gradient */}
            <div className="mt-12">
              <Button 
                onClick={() => setOpen(true)}
                className="px-12 py-6 text-xl font-semibold bg-gradient-to-r from-blue-600 via-blue-700 to-blue-900 hover:from-blue-700 hover:via-blue-800 hover:to-blue-950 text-white shadow-2xl transform hover:scale-105 transition-all duration-300 rounded-full"
                data-testid="button-get-started"
              >
                Get Started
                <ArrowRight className="ml-3 w-6 h-6" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 bg-gray-50 dark:bg-gray-800">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-6">
              Why choose Nia?
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto">
              A revolutionary platform that connects traditional mobile money to the blockchain ecosystem
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <div className="text-center p-8 bg-white dark:bg-gray-900 rounded-xl shadow-lg hover:shadow-xl transition-shadow duration-300">
              <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center mx-auto mb-6">
                <Coins className="w-8 h-8 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
                Cost-effective transfers
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Significantly reduce your transfer costs thanks to blockchain technology
              </p>
            </div>

            {/* Feature 2 */}
            <div className="text-center p-8 bg-white dark:bg-gray-900 rounded-xl shadow-lg hover:shadow-xl transition-shadow duration-300">
              <div className="w-16 h-16 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center mx-auto mb-6">
                <TrendingUp className="w-8 h-8 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
                Provide liquidity
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Participate in liquidity pools and generate passive income with your assets
              </p>
            </div>

            {/* Feature 3 */}
            <div className="text-center p-8 bg-white dark:bg-gray-900 rounded-xl shadow-lg hover:shadow-xl transition-shadow duration-300">
              <div className="w-16 h-16 bg-purple-100 dark:bg-purple-900 rounded-full flex items-center justify-center mx-auto mb-6">
                <Globe className="w-8 h-8 text-purple-600 dark:text-purple-400" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
                Simplified exchanges
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Easily exchange with other stablecoins and withdraw with complete simplicity
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it Works Section */}
      <section className="py-24 bg-white dark:bg-gray-900">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-6">
              How does it work?
            </h2>
          </div>

          <div className="space-y-8 max-w-4xl mx-auto">
            <div className="flex gap-4">
              <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0">
                1
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  Create an account
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Connect to Nia and enter your phone number.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0">
                2
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  Add mobile money to Nia account
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Send mobile money to Nia's dedicated escrow number with your number.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0">
                3
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  The equivalent of what you sent is created on-chain
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Receive the equivalent of what you created on-chain.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0">
                4
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  Use your tokens
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Transfer, provide liquidity, pay or exchange according to your needs.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0">
                5
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  Withdraw your tokens as needed
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Make a request and receive mobile money in your account.
                </p>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-gradient-to-r from-blue-600 via-blue-700 to-blue-900">
        <div className="container mx-auto max-w-4xl px-4 text-center">
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
            Ready to get started?
          </h2>
          <p className="text-xl text-blue-100 mb-10 max-w-2xl mx-auto">
            Join the decentralized mobile money revolution and discover a new way to manage your assets
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button 
              onClick={() => setOpen(true)}
              className="px-8 py-4 text-lg font-semibold bg-white text-blue-600 hover:bg-gray-100 shadow-lg"
              data-testid="button-start-depositor"
            >
              Connect Wallet
              <Users className="ml-2 w-5 h-5" />
            </Button>
            
            <Button 
              onClick={() => setLocation('/admin/login')}
              variant="outline"
              className="px-8 py-4 text-lg font-semibold border-white text-white hover:bg-white hover:text-blue-600"
              data-testid="button-admin-access"
            >
              Admin access
              <Shield className="ml-2 w-5 h-5" />
            </Button>
          </div>
        </div>
      </section>
      
      <WalletSelectionDialog
        open={open}
        setOpen={setOpen}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}