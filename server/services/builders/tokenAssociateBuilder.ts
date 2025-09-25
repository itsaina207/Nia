import { TokenAssociateTransaction, AccountId, TokenId } from "@hashgraph/sdk";

export interface TokenAssociateArgs {
  accountId: string;
  tokenIds: string[]; // une ou plusieurs
}

export const buildTokenAssociateTx = ({ accountId, tokenIds }: TokenAssociateArgs) => {
  console.log(`🔧 Building TokenAssociateTransaction for ${accountId} with tokens: ${tokenIds.join(", ")}`);
  
  return new TokenAssociateTransaction()
    .setAccountId(AccountId.fromString(accountId))
    .setTokenIds(tokenIds.map(TokenId.fromString));
};