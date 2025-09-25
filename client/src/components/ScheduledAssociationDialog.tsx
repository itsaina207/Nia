import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Copy, ExternalLink, Clock, CheckCircle, Wallet, Loader2, RefreshCw } from "lucide-react";
import { 
  createSponsoredAssociation, 
  getScheduleInfo, 
  generateIdempotencyKey, 
  getWalletSpecificInstructions,
  isScheduledTransactionSupported,
  pollScheduleStatus
} from "@/services/scheduled";

interface ScheduledAssociationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tokenIds: string[]; // Support multi-token
  accountId: string;
  walletType?: string;
}

export function ScheduledAssociationDialog({ 
  open, 
  onOpenChange, 
  tokenIds, 
  accountId, 
  walletType = "unknown" 
}: ScheduledAssociationDialogProps) {
  const { toast } = useToast();
  const [step, setStep] = useState<'create' | 'sign' | 'complete'>('create');
  const [scheduleId, setScheduleId] = useState<string>("");
  const [isCreating, setIsCreating] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [transactionId, setTransactionId] = useState<string>("");
  const [alreadyAssociated, setAlreadyAssociated] = useState(false);

  const createScheduledAssociation = async () => {
    setIsCreating(true);
    
    try {
      // Utiliser le service factorrisé
      const result = await createSponsoredAssociation({
        accountId,
        tokenIds,
        idempotencyKey: generateIdempotencyKey()
      });
      
      if (result.success) {
        if (result.alreadyAssociated) {
          setAlreadyAssociated(true);
          setStep('complete');
          toast({
            title: "✅ Déjà associé !",
            description: result.message,
            duration: 5000,
          });
        } else {
          setScheduleId(result.scheduleId!);
          setTransactionId(result.transactionId!);
          setStep('sign');
          
          toast({
            title: "✅ Association programmée créée !",
            description: `Schedule ID: ${result.scheduleId}. Maintenant, signez dans votre wallet.`,
            duration: 8000,
          });
        }
      } else {
        throw new Error(result.message || "Échec de création");
      }
    } catch (error: any) {
      console.error("Error creating scheduled association:", error);
      toast({
        title: "Erreur",
        description: error.message || "Impossible de créer l'association programmée",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const copyScheduleId = () => {
    navigator.clipboard.writeText(scheduleId);
    toast({
      title: "Copié !",
      description: "Schedule ID copié dans le presse-papier",
    });
  };

  const startPolling = async () => {
    if (!scheduleId) return;
    
    setIsPolling(true);
    try {
      const result = await pollScheduleStatus(scheduleId, 3000, 20);
      
      if (result.executed) {
        setStep('complete');
        toast({
          title: "🎉 Association exécutée !",
          description: "L'association a été complétée automatiquement.",
          duration: 5000,
        });
      } else if (result.deleted) {
        toast({
          title: "⚠️ Schedule supprimé",
          description: "Le schedule a été supprimé. Veuillez en créer un nouveau.",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      console.error("Polling error:", error);
      toast({
        title: "Erreur de vérification",
        description: "Impossible de vérifier l'état du schedule.",
        variant: "destructive",
      });
    } finally {
      setIsPolling(false);
    }
  };

  const markAsComplete = () => {
    setStep('complete');
    toast({
      title: "🎉 Association complétée !",
      description: alreadyAssociated ? "Les tokens étaient déjà associés." : "L'association a été réalisée avec succès.",
      duration: 5000,
    });
    
    // Fermer le dialog après un délai
    setTimeout(() => {
      onOpenChange(false);
    }, 2000);
  };

  const instructions = getWalletSpecificInstructions(walletType, scheduleId);
  const isSupported = isScheduledTransactionSupported(walletType);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-blue-500" />
            Association programmée sponsorisée
          </DialogTitle>
          <DialogDescription>
            Associez le token sans payer de frais HBAR grâce aux scheduled transactions.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Étapes */}
          <div className="flex items-center gap-4">
            <Badge variant={step === 'create' ? 'default' : 'secondary'} className="gap-1">
              <span className="w-4 h-4 rounded-full bg-white text-primary text-xs flex items-center justify-center">1</span>
              Créer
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

          {/* Étape 1: Créer */}
          {step === 'create' && (
            <div className="space-y-4">
              <Alert>
                <Wallet className="w-4 h-4" />
                <AlertDescription>
                  Une association programmée sera créée. Les frais seront payés par notre service, 
                  vous devrez seulement signer dans votre wallet.
                </AlertDescription>
              </Alert>
              
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="font-medium mb-2">Détails de l'association</h4>
                <div className="space-y-1 text-sm">
                  <p><strong>Tokens:</strong> {tokenIds.join(", ")}</p>
                  <p><strong>Votre Account ID:</strong> {accountId}</p>
                  <p><strong>Frais:</strong> Payés par le service (gratuit pour vous)</p>
                </div>
              </div>
            </div>
          )}

          {/* Étape 2: Signer */}
          {step === 'sign' && (
            <div className="space-y-4">
              <Alert>
                <CheckCircle className="w-4 h-4" />
                <AlertDescription>
                  Association créée avec succès ! Maintenant, signez dans votre wallet.
                </AlertDescription>
              </Alert>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-blue-800">Schedule ID</h4>
                    <p className="font-mono text-sm text-blue-700">{scheduleId}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={copyScheduleId}
                    className="border-blue-300"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {isSupported ? (
                <div className="space-y-3">
                  <h4 className="font-medium">Instructions pour {walletType.charAt(0).toUpperCase() + walletType.slice(1)}</h4>
                  <ol className="space-y-2">
                    {instructions.map((instruction, index) => (
                      <li key={index} className="flex items-start gap-3">
                        <span className="flex items-center justify-center w-6 h-6 bg-blue-100 text-blue-600 rounded-full text-sm font-medium flex-shrink-0 mt-0.5">
                          {index + 1}
                        </span>
                        <span className="text-sm">{instruction}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : (
                <Alert>
                  <AlertDescription>
                    Votre wallet pourrait ne pas supporter les scheduled transactions. 
                    Essayez avec HashPack ou Blade Wallet pour une meilleure expérience.
                  </AlertDescription>
                </Alert>
              )}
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
                  <p className="text-xs text-gray-500 mt-2">
                    Transaction: {transactionId}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          {step === 'create' && (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Annuler
              </Button>
              <Button 
                onClick={createScheduledAssociation}
                disabled={isCreating}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {isCreating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Création...
                  </>
                ) : (
                  <>
                    <Clock className="w-4 h-4 mr-2" />
                    Créer l'association
                  </>
                )}
              </Button>
            </>
          )}

          {step === 'sign' && (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Fermer
              </Button>
              <Button 
                onClick={markAsComplete}
                className="bg-green-600 hover:bg-green-700"
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                J'ai signé !
              </Button>
              {transactionId && (
                <Button
                  variant="outline"
                  onClick={() => window.open(`https://hashscan.io/testnet/transaction/${transactionId}`, '_blank')}
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Voir sur Hashscan
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}