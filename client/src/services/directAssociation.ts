import { apiRequest, queryClient } from "@/lib/queryClient";

export interface DirectAssociationParams {
  accountId: string;
  tokenIds: string[];
}

export interface DirectAssociationPrepareResult {
  success: boolean;
  transactionBytes?: string;
  transactionId?: string;
  alreadyAssociated?: boolean;
  tokensToAssociate?: string[];
  message?: string;
}

export interface DirectAssociationExecuteResult {
  success: boolean;
  transactionId?: string;
  message?: string;
}

/**
 * Service pour gerer les associations directes de tokens
 * Alternative aux scheduled transactions qui ne sont pas whitelistées
 */

/**
 * Prépare une transaction d'association directe (backend paie, utilisateur signe)
 */
export async function prepareDirectAssociation({
  accountId,
  tokenIds
}: DirectAssociationParams): Promise<DirectAssociationPrepareResult> {
  try {
    const response = await apiRequest("POST", "/api/token-associations/prepare", {
      accountId,
      tokenIds
    });
    
    const result = await response.json() as DirectAssociationPrepareResult;

    if (!result.success) {
      throw new Error(result.message || "Échec de la préparation de l'association");
    }

    return result;
  } catch (error: any) {
    console.error("Error preparing direct association:", error);
    throw new Error(error.message || "Impossible de préparer l'association");
  }
}

/**
 * Exécute une transaction d'association directe signée par l'utilisateur
 */
export async function executeDirectAssociation(
  transactionBytes: string
): Promise<DirectAssociationExecuteResult> {
  try {
    const response = await apiRequest("POST", "/api/token-associations/execute", {
      transactionBytes
    });
    
    const result = await response.json() as DirectAssociationExecuteResult;

    if (!result.success) {
      throw new Error(result.message || "Échec de l'exécution de l'association");
    }

    return result;
  } catch (error: any) {
    console.error("Error executing direct association:", error);
    throw new Error(error.message || "Impossible d'exécuter l'association");
  }
}

/**
 * Processus complet d'association directe avec wallet integration
 * 1. Prépare la transaction (backend paie)
 * 2. L'utilisateur signe via son wallet
 * 3. Exécute la transaction signée
 */
export async function performDirectTokenAssociation({
  accountId,
  tokenIds,
  walletApi
}: DirectAssociationParams & { walletApi?: any }): Promise<DirectAssociationExecuteResult> {
  
  // Étape 1: Préparer la transaction
  const prepareResult = await prepareDirectAssociation({ accountId, tokenIds });
  
  if (prepareResult.alreadyAssociated) {
    return {
      success: true,
      message: "Tokens déjà associés ! Aucune action nécessaire."
    };
  }

  if (!prepareResult.transactionBytes) {
    throw new Error("Aucune transaction à signer - préparation échouée");
  }

  // Étape 2: Faire signer par l'utilisateur via son wallet
  if (!walletApi || !walletApi.signTransaction) {
    throw new Error("Wallet API non disponible. Veuillez vous connecter à votre wallet.");
  }

  let signedTransactionBytes: string;
  try {
    // Note: Cette partie dépendra de l'API spécifique du wallet (HashPack, WalletConnect, etc.)
    signedTransactionBytes = await walletApi.signTransaction(prepareResult.transactionBytes);
  } catch (error: any) {
    throw new Error(`Échec de signature: ${error.message || "Signature refusée"}`);
  }

  // Étape 3: Exécuter la transaction signée
  const executeResult = await executeDirectAssociation(signedTransactionBytes);
  
  // Invalider les caches pertinents après succès
  if (executeResult.success) {
    await queryClient.invalidateQueries({ 
      queryKey: ['/api/lp-token-claims'] 
    });
  }

  return executeResult;
}

/**
 * Génère une clé d'idempotence pour éviter les duplications
 */
export function generateIdempotencyKey(): string {
  return `direct_assoc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Vérifie si l'association directe est supportée par le wallet
 */
export function isDirectAssociationSupported(walletType: string): boolean {
  // Pour l'instant, on assume que tous les wallets supportent les signatures de transactions
  // (contrairement aux scheduled transactions qui sont moins supportées)
  const supportedWallets = ['hashpack', 'walletconnect', 'blade', 'metamask'];
  return supportedWallets.includes(walletType.toLowerCase());
}

/**
 * Obtient les instructions spécifiques au wallet pour l'association directe
 */
export function getDirectAssociationInstructions(walletType: string): string[] {
  const walletLower = walletType.toLowerCase();
  
  switch (walletLower) {
    case 'hashpack':
      return [
        "Une popup HashPack va s'ouvrir automatiquement",
        "Vérifiez les détails de la transaction",
        "Cliquez sur 'Sign' pour confirmer",
        "L'association sera exécutée immédiatement"
      ];
    
    case 'walletconnect':
      return [
        "Votre wallet va recevoir une demande de signature",
        "Ouvrez votre wallet mobile si nécessaire",
        "Vérifiez les détails de la transaction",
        "Confirmez la signature dans votre wallet"
      ];
    
    case 'blade':
      return [
        "Une popup Blade Wallet va s'ouvrir",
        "Vérifiez les détails de la transaction",
        "Entrez votre mot de passe si demandé",
        "Confirmez la signature"
      ];
    
    default:
      return [
        "Votre wallet va demander une signature",
        "Vérifiez les détails de la transaction",
        "Confirmez pour procéder à l'association",
        "L'opération sera gratuite pour vous"
      ];
  }
}