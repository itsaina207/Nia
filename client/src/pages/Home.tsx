import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { ArrowRight, Coins, TrendingUp, Shield, Users, Globe } from "lucide-react";

export default function Home() {
  const [, setLocation] = useLocation();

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
              Nia permet de représenter la mobile money sur la blockchain afin de permettre les transferts à moindre coûts, fournir de la liquidité, payer et permettre les échanges avec les autres stablecoins pour effectuer des retraits.
            </p>
            
            {/* CTA Button with Gradient */}
            <div className="mt-12">
              <Button 
                onClick={() => setLocation('/depositor')}
                className="px-12 py-6 text-xl font-semibold bg-gradient-to-r from-blue-600 via-blue-700 to-blue-900 hover:from-blue-700 hover:via-blue-800 hover:to-blue-950 text-white shadow-2xl transform hover:scale-105 transition-all duration-300"
                data-testid="button-get-started"
              >
                Commencer maintenant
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
              Pourquoi choisir Nia ?
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto">
              Une plateforme révolutionnaire qui connecte la mobile money traditionnelle à l'écosystème blockchain
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <div className="text-center p-8 bg-white dark:bg-gray-900 rounded-xl shadow-lg hover:shadow-xl transition-shadow duration-300">
              <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center mx-auto mb-6">
                <Coins className="w-8 h-8 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
                Transferts économiques
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Réduisez considérablement les coûts de vos transferts grâce à la technologie blockchain
              </p>
            </div>

            {/* Feature 2 */}
            <div className="text-center p-8 bg-white dark:bg-gray-900 rounded-xl shadow-lg hover:shadow-xl transition-shadow duration-300">
              <div className="w-16 h-16 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center mx-auto mb-6">
                <TrendingUp className="w-8 h-8 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
                Fournir de la liquidité
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Participez aux pools de liquidité et générez des revenus passifs avec vos actifs
              </p>
            </div>

            {/* Feature 3 */}
            <div className="text-center p-8 bg-white dark:bg-gray-900 rounded-xl shadow-lg hover:shadow-xl transition-shadow duration-300">
              <div className="w-16 h-16 bg-purple-100 dark:bg-purple-900 rounded-full flex items-center justify-center mx-auto mb-6">
                <Globe className="w-8 h-8 text-purple-600 dark:text-purple-400" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
                Échanges simplifiés
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Échangez facilement avec d'autres stablecoins et effectuez des retraits en toute simplicité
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
              Comment ça fonctionne ?
            </h2>
          </div>

          <div className="space-y-8 max-w-4xl mx-auto">
            <div className="flex gap-4">
              <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0">
                1
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  Créer un compte
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Connectez-vous à Nia et renseignez votre numéro de téléphone.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0">
                2
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  Ajoutez de la mobile money au compte Nia
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Envoyez de la mobile money au numéro dédié séquestre Nia avec votre numéro.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0">
                3
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  L'équivalent de ce que vous avez envoyé est créé sur la chaîne
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Recevez l'équivalent de ce que vous avez créé sur la chaîne.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0">
                4
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  Utilisez vos tokens
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Transférez, fournissez de la liquidité, payez ou échangez selon vos besoins.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0">
                5
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  Retirez vos tokens au besoin
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Faites une demande et recevez en mobile money sur votre compte.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-16 bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 rounded-2xl p-8 text-center max-w-md mx-auto">
            <div className="space-y-6">
              <div className="w-20 h-20 bg-gradient-to-r from-blue-600 to-blue-800 rounded-full flex items-center justify-center mx-auto">
                <Shield className="w-10 h-10 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white">
                Sécurisé par Hedera
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Profitez de la sécurité et de la rapidité de la blockchain Hedera pour tous vos transferts
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-gradient-to-r from-blue-600 via-blue-700 to-blue-900">
        <div className="container mx-auto max-w-4xl px-4 text-center">
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
            Prêt à commencer ?
          </h2>
          <p className="text-xl text-blue-100 mb-10 max-w-2xl mx-auto">
            Rejoignez la révolution de la mobile money décentralisée et découvrez une nouvelle façon de gérer vos actifs
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button 
              onClick={() => setLocation('/depositor')}
              className="px-8 py-4 text-lg font-semibold bg-white text-blue-600 hover:bg-gray-100 shadow-lg"
              data-testid="button-start-depositor"
            >
              Devenir déposant
              <Users className="ml-2 w-5 h-5" />
            </Button>
            
            <Button 
              onClick={() => setLocation('/admin/login')}
              variant="outline"
              className="px-8 py-4 text-lg font-semibold border-white text-white hover:bg-white hover:text-blue-600"
              data-testid="button-admin-access"
            >
              Accès administrateur
              <Shield className="ml-2 w-5 h-5" />
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}