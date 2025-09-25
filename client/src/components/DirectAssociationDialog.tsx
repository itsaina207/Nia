import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, Wallet, Loader2, ExternalLink, Zap } from "lucide-react";
import { 
  prepareDirectAssociation, 
  executeDirectAssociation,
  getDirectAssociationInstructions,
  isDirectAssociationSupported,
  generateIdempotencyKey
} from "@/services/directAssociation";

interface DirectAssociationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tokenIds: string[];
  accountId: string;
  walletType?: string;
  walletApi?: any; // L'API du wallet connecté
  onSuccess?: () => void;
}

export function DirectAssociationDialog({ 
  open, 
  onOpenChange, 
  tokenIds, 
  accountId, 
  walletType = "unknown",
  walletApi,
  onSuccess
}: DirectAssociationDialogProps) {
  const { toast } = useToast();
  const [step, setStep] = useState<'prepare' | 'sign' | 'complete'>('prepare');
  const [isProcessing, setIsProcessing] = useState(false);
  const [transactionId, setTransactionId] = useState<string>("");
  const [alreadyAssociated, setAlreadyAssociated] = useState(false);
  const [error, setError] = useState<string>("");

  const performDirectAssociation = async () => {
    setIsProcessing(true);
    setError("");
    
    try {
      // Étape 1: Préparer la transaction
      setStep('sign');
      const prepareResult = await prepareDirectAssociation({ 
        accountId, 
        tokenIds 
      });
      
      if (prepareResult.alreadyAssociated) {
        setAlreadyAssociated(true);
        setStep('complete');
        toast({
          title: "✅ Déjà associé !",
          description: prepareResult.message,
          duration: 5000,
        });
        return;
      }

      if (!prepareResult.transactionBytes) {
        throw new Error("Impossible de préparer la transaction d'association");
      }

      // Étape 2: Faire signer par l'utilisateur via son wallet
      if (!walletApi || !walletApi.signTransaction) {
        throw new Error("Veuillez vous connecter à votre wallet pour continuer");
      }

      let signedTransactionBytes: string;
      try {
        toast({
          title: "🔐 Signature requise",
          description: "Veuillez signer la transaction dans votre wallet",
          duration: 8000,
        });
        
        signedTransactionBytes = await walletApi.signTransaction(prepareResult.transactionBytes);
      } catch (walletError: any) {
        throw new Error(`Signature échouée: ${walletError.message || "Signature refusée par l'utilisateur"}`);
      }

      // Étape 3: Exécuter la transaction signée
      const executeResult = await executeDirectAssociation(signedTransactionBytes);
      
      if (executeResult.success) {
        setTransactionId(executeResult.transactionId || "");
        setStep('complete');
        
        toast({
          title: "🎉 Association réussie !",
          description: "Les tokens sont maintenant associés à votre compte",
          duration: 8000,
        });
        
        // Callback de succès
        onSuccess?.();
        
        // Auto-fermer après succès
        setTimeout(() => {
          onOpenChange(false);
        }, 3000);
      } else {
        throw new Error(executeResult.message || "Échec de l'exécution");
      }
      
    } catch (error: any) {
      console.error("Error in direct association:", error);
      setError(error.message);
      setStep('prepare'); // Retour à l'étape initiale
      
      toast({
        title: "❌ Erreur d'association",
        description: error.message || "Impossible de compléter l'association",
        variant: "destructive",
        duration: 10000,
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const resetDialog = () => {
    setStep('prepare');
    setError("");
    setTransactionId("");
    setAlreadyAssociated(false);
  };

  const isSupported = isDirectAssociationSupported(walletType);
  const instructions = getDirectAssociationInstructions(walletType);

  return (
    <Dialog 
      open={open} 
      onOpenChange={(open) => {
        if (!open) resetDialog();
        onOpenChange(open);
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-500" />
            Association directe sponsorisée
          </DialogTitle>
          <DialogDescription>
            Associez les tokens directement avec votre wallet. Le backend paie les frais !
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Étapes */}
          <div className="flex items-center gap-4">
            <Badge variant={step === 'prepare' ? 'default' : 'secondary'} className="gap-1">
              <span className="w-4 h-4 rounded-full bg-white text-primary text-xs flex items-center justify-center">1</span>
              Préparer
            </Badge>
            <Badge variant={step === 'sign' ? 'default' : 'secondary'} className="gap-1">
              <span className="w-4 h-4 rounded-full bg-white text-primary text-xs flex items-center justify-center">2</span>
              Signer
            </Badge>
            <Badge variant={step === 'complete' ? 'default' : 'secondary'} className="gap-1">
              <span className="w-4 h-4 rounded-full bg-white text-primary text-xs flex items-center justify-center">3</span>
              Terminé
            </Badge>
          </div>

          {/* Erreur globale */}
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Étape 1: Préparer */}
          {step === 'prepare' && (
            <div className="space-y-4">
              <Alert>
                <Zap className="w-4 h-4 text-amber-500" />
                <AlertDescription>
                  Une transaction d'association sera préparée et signée directement par votre wallet. 
                  Les frais seront payés par notre service - c'est gratuit pour vous !
                </AlertDescription>
              </Alert>
              
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="font-medium mb-2">Détails de l'association</h4>
                <div className="space-y-1 text-sm">
                  <p><strong>Tokens:</strong> {tokenIds.join(", ")}</p>
                  <p><strong>Votre Account ID:</strong> {accountId}</p>
                  <p><strong>Wallet:</strong> {walletType}</p>
                  <p><strong>Frais:</strong> Payés par le service (gratuit pour vous)</p>
                </div>
              </div>

              {!isSupported && (
                <Alert>
                  <AlertDescription>
                    Votre wallet pourrait ne pas supporter cette fonctionnalité. 
                    Essayez avec HashPack ou Blade Wallet pour une meilleure expérience.
                  </AlertDescription>
                </Alert>
              )}

              {!walletApi && (
                <Alert variant="destructive">
                  <AlertDescription>
                    Aucun wallet connecté détecté. Veuillez vous connecter à votre wallet avant de continuer.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}

          {/* Étape 2: Signature */}
          {step === 'sign' && (
            <div className="space-y-4">
              <Alert>
                <Wallet className="w-4 h-4" />
                <AlertDescription>
                  Signature en cours... Suivez les instructions de votre wallet.
                </AlertDescription>
              </Alert>

              <div className="space-y-3">
                <h4 className="font-medium">Instructions pour {walletType.charAt(0).toUpperCase() + walletType.slice(1)}</h4>
                <ol className="space-y-2">
                  {instructions.map((instruction, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <span className="flex items-center justify-center w-6 h-6 bg-amber-100 text-amber-600 rounded-full text-sm font-medium flex-shrink-0 mt-0.5">
                        {index + 1}
                      </span>
                      <span className="text-sm">{instruction}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          {/* Étape 3: Terminé */}
          {step === 'complete' && (
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle className="w-8 h-8 text-green-600" />
              </div>
              <div>
                <h3 className="text-lg font-medium text-green-800">
                  {alreadyAssociated ? "Déjà associé !" : "Association réussie !"}
                </h3>
                <p className="text-sm text-green-600 mt-1">
                  {alreadyAssociated 
                    ? "Les tokens étaient déjà associés à votre compte."
                    : `Les tokens ${tokenIds.join(", ")} sont maintenant associés à votre compte.`}
                </p>
                {transactionId && (
                  <div className="mt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.open(`https://hashscan.io/testnet/transaction/${transactionId}`, '_blank')}
                      className="text-xs"
                    >
                      <ExternalLink className="w-3 h-3 mr-1" />
                      Voir sur Hashscan
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          {step === 'prepare' && (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Annuler
              </Button>
              <Button 
                onClick={performDirectAssociation}
                disabled={isProcessing || !walletApi}
                className="bg-amber-600 hover:bg-amber-700"
                data-testid="button-start-direct-association"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Traitement...
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 mr-2" />
                    Commencer l'association
                  </>
                )}
              </Button>
            </>
          )}

          {step === 'sign' && (
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
              <span className="text-sm text-gray-600">En attente de signature...</span>
            </div>
          )}

          {step === 'complete' && (
            <Button onClick={() => onOpenChange(false)} className="bg-green-600 hover:bg-green-700">
              Fermer
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}