// Service frontend pour les scheduled transactions factorrisé et réutilisable

export interface CreateScheduledAssociationParams {
  accountId: string;
  tokenIds: string[];
  idempotencyKey?: string;
}

export interface ScheduledAssociationResult {
  success: boolean;
  scheduleId?: string;
  transactionId?: string;
  userSignatureRequired: boolean;
  alreadyAssociated?: boolean;
  tokensToAssociate?: string[];
  message: string;
  instructions?: string[];
  idempotent?: boolean;
}

export interface ScheduleInfo {
  success: boolean;
  scheduleId?: string;
  scheduledTransactionId?: string;
  executed?: Date | null;
  deleted?: Date | null;
  signers?: string[];
  adminKey?: string;
}

/**
 * Créer une association programmée sponsorisée
 */
export async function createSponsoredAssociation(
  params: CreateScheduledAssociationParams
): Promise<ScheduledAssociationResult> {
  console.log(`🔗 Creating sponsored association for ${params.accountId} with tokens:`, params.tokenIds);
  
  const response = await fetch("/api/scheduled-associations/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
  }

  const result = await response.json();
  
  console.log(`✅ Sponsored association result:`, result);
  return result;
}

/**
 * Obtenir les informations d'un schedule
 */
export async function getScheduleInfo(scheduleId: string): Promise<ScheduleInfo> {
  console.log(`🔍 Getting schedule info for: ${scheduleId}`);
  
  const response = await fetch(`/api/scheduled/${scheduleId}`);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
  }

  const result = await response.json();
  
  // Convertir les dates si présentes
  if (result.executed && typeof result.executed === 'string') {
    result.executed = new Date(result.executed);
  }
  if (result.deleted && typeof result.deleted === 'string') {
    result.deleted = new Date(result.deleted);
  }
  
  console.log(`📊 Schedule info result:`, result);
  return result;
}

/**
 * Générer une clé d'idempotence unique
 */
export function generateIdempotencyKey(): string {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Helper pour les instructions spécifiques par wallet
 */
export function getWalletSpecificInstructions(walletType: string, scheduleId: string): string[] {
  const baseInstructions = [
    "1. Ouvrez votre wallet Hedera",
    "2. Recherchez l'option 'Sign Scheduled Transaction'",
    `3. Entrez le Schedule ID: ${scheduleId}`,
    "4. Confirmez la signature",
    "5. L'association s'exécutera automatiquement (gratuit !)"
  ];

  switch (walletType.toLowerCase()) {
    case 'hashpack':
      return [
        "1. Ouvrez HashPack",
        "2. Allez dans 'Transactions' > 'Sign Scheduled Transaction'",
        `3. Entrez le Schedule ID: ${scheduleId}`,
        "4. Vérifiez les détails et confirmez",
        "5. L'association s'exécutera automatiquement"
      ];
    
    case 'blade':
      return [
        "1. Ouvrez Blade Wallet",
        "2. Trouvez l'option 'Scheduled Transactions'",
        `3. Entrez le Schedule ID: ${scheduleId}`,
        "4. Signez la transaction",
        "5. L'association se complétera automatiquement"
      ];
    
    case 'walletconnect':
      return [
        "1. Dans votre wallet connecté",
        "2. Cherchez 'Sign Scheduled Transaction'",
        `3. Schedule ID: ${scheduleId}`,
        "4. Confirmez la signature",
        "5. Attendez l'exécution automatique"
      ];
    
    default:
      return baseInstructions;
  }
}

/**
 * Vérifier si un wallet supporte les scheduled transactions
 */
export function isScheduledTransactionSupported(walletType: string): boolean {
  const supportedWallets = ['hashpack', 'blade', 'walletconnect'];
  return supportedWallets.includes(walletType.toLowerCase());
}

/**
 * Polling helper pour vérifier l'état d'un schedule
 */
export async function pollScheduleStatus(
  scheduleId: string, 
  intervalMs: number = 3000, 
  maxAttempts: number = 20
): Promise<ScheduleInfo> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const info = await getScheduleInfo(scheduleId);
      
      // Si exécuté ou supprimé, arrêter le polling
      if (info.executed || info.deleted) {
        return info;
      }
      
      // Attendre avant le prochain poll
      if (attempt < maxAttempts - 1) {
        await new Promise(resolve => setTimeout(resolve, intervalMs));
      }
    } catch (error) {
      console.warn(`Polling attempt ${attempt + 1} failed:`, error);
      
      // Si c'est la dernière tentative, propager l'erreur
      if (attempt === maxAttempts - 1) {
        throw error;
      }
      
      // Sinon, attendre et réessayer
      await new Promise(resolve => setTimeout(resolve, intervalMs));
    }
  }
  
  throw new Error(`Schedule ${scheduleId} status check timed out after ${maxAttempts} attempts`);
}