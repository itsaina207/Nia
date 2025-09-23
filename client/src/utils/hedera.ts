import { AccountId } from "@hashgraph/sdk";

/**
 * Parse recipient input that can be either an Account ID (0.0.123456) or EVM address (0x...)
 */
export function parseRecipient(input: string): AccountId {
  const trimmedInput = input.trim();
  
  if (trimmedInput.startsWith("0x")) {
    // EVM address - convert to AccountId for testnet (shard 0, realm 0)
    return AccountId.fromEvmAddress(0, 0, trimmedInput);
  } else {
    // Account ID format
    return AccountId.fromString(trimmedInput);
  }
}

/**
 * Format account ID for display - truncate long addresses
 */
export function formatAccountId(accountId: string): string {
  if (accountId.startsWith("0x") && accountId.length > 10) {
    return `${accountId.slice(0, 6)}...${accountId.slice(-4)}`;
  }
  return accountId;
}