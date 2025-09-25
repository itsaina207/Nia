import { Client, AccountInfoQuery, AccountId } from "@hashgraph/sdk";

/**
 * Vérifie si un compte est déjà associé à des tokens spécifiés
 * @param client Client Hedera
 * @param accountId Account ID à vérifier
 * @param tokenIds Liste des token IDs à vérifier
 * @returns Liste des tokens NON associés (qui ont besoin d'association)
 */
export async function getMissingTokenAssociations(
  client: Client, 
  accountId: string, 
  tokenIds: string[]
): Promise<string[]> {
  try {
    console.log(`🔍 Checking token associations for account ${accountId}...`);
    
    // Récupérer les infos du compte
    const accountInfo = await new AccountInfoQuery()
      .setAccountId(AccountId.fromString(accountId))
      .execute(client);

    // Extraire les tokens déjà associés
    const associatedTokens = new Set(
      accountInfo.tokenRelationships ? Array.from(accountInfo.tokenRelationships.values()).map((rel: any) => rel.tokenId.toString()) : []
    );

    // Filtrer pour trouver les tokens manquants
    const missingTokens = tokenIds.filter(tokenId => !associatedTokens.has(tokenId));
    
    console.log(`📊 Account ${accountId}:`);
    console.log(`   - Associated tokens: ${associatedTokens.size}`);
    console.log(`   - Requested tokens: ${tokenIds.length}`);
    console.log(`   - Missing tokens: ${missingTokens.length} (${missingTokens.join(", ")})`);
    
    return missingTokens;
    
  } catch (error) {
    console.error(`❌ Failed to check token associations for ${accountId}:`, error);
    
    // En cas d'erreur, on assume que tous les tokens doivent être associés
    // C'est plus safe que de bloquer complètement
    console.log(`⚠️ Fallback: assuming all tokens need association`);
    return tokenIds;
  }
}

/**
 * Vérifie si tous les tokens sont déjà associés
 */
export async function areAllTokensAssociated(
  client: Client,
  accountId: string,
  tokenIds: string[]
): Promise<boolean> {
  const missing = await getMissingTokenAssociations(client, accountId, tokenIds);
  return missing.length === 0;
}