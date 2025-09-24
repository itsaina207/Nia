// Hedera Mirror Node resolver service
// Based on the comprehensive guide provided

const MIRROR = {
  mainnet: "https://mainnet-public.mirrornode.hedera.com/api/v1",
  testnet: "https://testnet.mirrornode.hedera.com/api/v1", 
  previewnet: "https://previewnet.mirrornode.hedera.com/api/v1",
} as const;

export type HederaNetwork = keyof typeof MIRROR;

export async function resolveToAccountId(
  input: string,
  network: HederaNetwork = "testnet"
): Promise<string> {
  // Si déjà 0.0.x → renvoie tel quel
  if (/^0\.0\.\d+$/.test(input)) return input;

  // Accepte alias (0.0.<40 hex>) OU 0x<40 hex> OU clé publique alias
  const url = `${MIRROR[network]}/accounts/${encodeURIComponent(input)}`;
  
  console.log(`🔍 Resolving address ${input} via Mirror Node...`);
  
  try {
    const res = await fetch(url);
    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Mirror lookup failed (${res.status}): ${errorText}`);
    }
    const data = await res.json();
    if (!data?.account) throw new Error("No account field in mirror response");
    
    const accountId = data.account as string; // e.g. "0.0.6890300"
    console.log(`✅ Resolved ${input} → ${accountId}`);
    return accountId;
  } catch (error) {
    console.error(`❌ Failed to resolve ${input}:`, error);
    throw error;
  }
}

export async function isAssociated(
  accountId: string, 
  tokenId: string, 
  network: HederaNetwork = "testnet"
): Promise<boolean> {
  const url = `${MIRROR[network]}/accounts/${accountId}/tokens?token.id=${tokenId}`;
  
  console.log(`🔗 Checking token association for ${accountId} with token ${tokenId}...`);
  
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Mirror tokens lookup failed (${res.status})`);
    const data = await res.json();
    const isAssoc = Array.isArray(data?.tokens) && data.tokens.length > 0;
    
    console.log(`${isAssoc ? '✅' : '❌'} Token ${tokenId} ${isAssoc ? 'is' : 'is not'} associated with account ${accountId}`);
    return isAssoc;
  } catch (error) {
    console.error(`❌ Failed to check association:`, error);
    throw error;
  }
}

export async function getPendingAirdrops(
  accountId: string, 
  network: HederaNetwork = "testnet"
): Promise<any[]> {
  const url = `${MIRROR[network]}/accounts/${accountId}/airdrops/pending`;
  
  console.log(`📨 Checking pending airdrops for account ${accountId}...`);
  
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Mirror airdrops lookup failed (${res.status})`);
    const data = await res.json();
    const airdrops = data?.airdrops ?? [];
    
    console.log(`📨 Found ${airdrops.length} pending airdrops for ${accountId}`);
    return airdrops;
  } catch (error) {
    console.error(`❌ Failed to get pending airdrops:`, error);
    throw error;
  }
}

// Validate input format
export function validateAccountInput(input: string): { isValid: boolean; type: 'accountId' | 'evmAddress' | 'invalid' } {
  // Account ID format: 0.0.123456
  if (/^0\.0\.\d+$/.test(input)) {
    return { isValid: true, type: 'accountId' };
  }
  
  // EVM address format: 0x followed by 40 hex characters
  if (/^0x[a-fA-F0-9]{40}$/.test(input)) {
    return { isValid: true, type: 'evmAddress' };
  }
  
  return { isValid: false, type: 'invalid' };
}