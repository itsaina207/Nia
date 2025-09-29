// SMS Classification Service for Orange Money transactions
// Based on regex patterns for different transaction types

export interface ClassificationResult {
  category: string;
  subcategory?: string;
  extractedData: Record<string, string>;
  isFinancial: boolean;
  score: number; // Credit scoring impact (positive/negative/neutral)
}

export interface RegexPattern {
  category: string;
  subcategory?: string;
  regex: RegExp;
  isFinancial: boolean;
  scoreImpact: number; // +1 positive, 0 neutral, -1 negative
  fieldMapping: string[]; // Map captured groups to field names
}

export class SMSClassifier {
  private patterns: RegexPattern[] = [
    // 1) Bank → Wallet (B2W)
    {
      category: "Bank to Wallet",
      subcategory: "B2W Transfer",
      regex: /You have transfered\s+([\d\s.,]+)\s*AR\s+on your Orange Money account from your account\s+(.+?)\.\s*Fees:\s*([\d\s.,]+)\s*AR\.\s*New Orange Money balance:\s*([\d\s.,]+)\s*AR\s+(CI\d{6}\.\d{4}\.[A-Z0-9]+)/i,
      isFinancial: true,
      scoreImpact: 1,
      fieldMapping: ["amount", "bank", "fees", "balance", "txid"]
    },

    // 2A) P2P sortant - vers nom (téléphone)
    {
      category: "P2P Outgoing",
      subcategory: "Transfer to Contact",
      regex: /Votre\s+transfert\s+de\s+([\d\s.,]+)\s*A?R?\s+vers\s+([^()]+?)\s*\(\s*(0[2-9]\d{8})\s*\)\s*:?.*?est\s+r[ée]ussi\.?\s*Frais:\s*([\d\s.,]+)\s*A?R?\.?\s*(?:Votre\s+solde\s+est\s+de|Nouveau\s+Solde:)\s*([\d\s.,]+)\s*A?R?/i,
      isFinancial: true,
      scoreImpact: 0,
      fieldMapping: ["amount", "benef_name", "benef_msisdn", "fees", "balance"]
    },

    // 2B) P2P sortant - vers téléphone seul
    {
      category: "P2P Outgoing", 
      subcategory: "Transfer to Phone",
      regex: /Votre\s+transfert\s+de\s+([\d\s.,]+)\s*A?R?\s+vers\s+(0[2-9]\d{8})\s+est\s+r[ée]ussi\.?\s*Frais:\s*([\d\s.,]+)\s*A?R?\.?\s*(?:Nouveau\s+Solde:|Votre\s+solde\s+est\s+de)\s*([\d\s.,]+)\s*A?R?/i,
      isFinancial: true,
      scoreImpact: 0,
      fieldMapping: ["amount", "benef_msisdn", "fees", "balance"]
    },

    // 3A) P2P entrant - international avec "de la part de" et numéro +237
    {
      category: "P2P Incoming",
      subcategory: "International Transfer", 
      regex: /Vous\s+avez\s+recu\s+un\s+transfert\s+de\s+([\d\s.,]+)\s*AR\s+de\s+la\s+part\s+de\s+([\+\d\s]+)\.\s*Nouveau\s+Solde:\s*([\d\s.,]+)\s*AR\s*Trans\s+Id:\s*([A-Za-z0-9.\-]+)/i,
      isFinancial: true,
      scoreImpact: 1,
      fieldMapping: ["amount", "sender", "balance", "txid"]
    },

    // 3B) P2P entrant - international (regex amélioré pour autres formats)
    {
      category: "P2P Incoming",
      subcategory: "International Transfer", 
      regex: /\s*Vous\s+avez\s+r[eçc]u\s+un\s+transfert\s+(international\s+)?de\s+([\d\s.,]+)\s*A?R?.*?(?:de\s+la\s+part\s+de\s+([\+\d\s]+))\.\s*(?:Votre\s+nouveau\s+solde\s+est\s*:|Nouveau\s+Solde:\s*)([\d\s.,]+)\s*A?R?.*?(?:Trans(?:\s*Id)?\s*:?\s*([A-Za-z0-9.\-]+))?/i,
      isFinancial: true,
      scoreImpact: 1,
      fieldMapping: ["intl", "amount", "sender", "balance", "txid"]
    },

    // 3C) P2P entrant - venant du 03… (transfert domestique)
    {
      category: "P2P Incoming",
      subcategory: "Domestic Transfer",
      regex: /Vous\s+avez\s+r[eçc]u\s+un\s+transfert\s+([\d\s.,]+)\s*A?R?\s+venant\s+du\s+(0[2-9]\d{8}).*?Nouveau\s+Solde:\s*([\d\s.,]+)\s*A?R?/i,
      isFinancial: true,
      scoreImpact: 1,
      fieldMapping: ["amount", "sender_msisdn", "balance"]
    },

    // 3D) P2P entrant - format général avec "avez reçu"
    {
      category: "P2P Incoming",
      subcategory: "General Transfer",
      regex: /Vous\s+avez\s+r[eçc]u\s+(?:un\s+transfert\s+|[^\d]*?)([\d\s.,]+)\s*A?R?.*?(?:nouveau\s+solde|Nouveau\s+Solde)\s*:?\s*([\d\s.,]+)\s*A?R?/i,
      isFinancial: true,
      scoreImpact: 1,
      fieldMapping: ["amount", "balance"]
    },

    // 3E) P2P entrant - avec nom de l'expéditeur
    {
      category: "P2P Incoming",
      subcategory: "Named Sender Transfer",
      regex: /Vous\s+avez\s+r[eçc]u\s+un\s+transfert\s+de\s+([\d\s.,]+)\s*A?R?\s+de\s+([^\d]+?)\s*(?:Nouveau\s+solde|Solde)\s*:?\s*([\d\s.,]+)\s*A?R?/i,
      isFinancial: true,
      scoreImpact: 1,
      fieldMapping: ["amount", "sender_name", "balance"]
    },

    // 3F) P2P entrant - format avec "envoyé par"
    {
      category: "P2P Incoming",
      subcategory: "Sent By Transfer",
      regex: /([\d\s.,]+)\s*A?R?\s+(?:ont\s+été\s+)?envoy[eé]s?\s+(?:par|de)\s+([^\d]+?)\s*(?:vers|sur)\s+votre\s+compte.*?(?:nouveau\s+solde|Solde)\s*:?\s*([\d\s.,]+)\s*A?R?/i,
      isFinancial: true,
      scoreImpact: 1,
      fieldMapping: ["amount", "sender_name", "balance"]
    },

    // 4) Paiement marchand
    {
      category: "Merchant Payment",
      subcategory: "Payment",
      regex: /Votre\s+paiement\s+de\s+([\d\s.,]+)\s*A?R?\s+aupr[eè]s\s+de\s+(.+?)\s+est\s+r[ée]ussi\.?\s*Frais:\s*([\d\s.,]+)\s*A?R?\.?\s*(?:Nouveau\s+solde\s*:|Nouveau\s+Solde:)\s*([\d\s.,]+)\s*A?R?/i,
      isFinancial: true,
      scoreImpact: 0,
      fieldMapping: ["amount", "merchant", "fees", "balance"]
    },

    // 5) Cash-in (dépôt en agence)
    {
      category: "Cash In",
      subcategory: "Agency Deposit",
      regex: /Votre\s+d[ée]pot\s+de\s+([\d\s.,]+)\s*Ar\s+par\s+le\s+(0[2-9]\d{8})\s+est\s+r[ée]ussi\.\s*Nouveau\s+solde:\s*([\d\s.,]+)\s*Ar\s*\.?\s*Trans\s*Id\s*:?\s*(CI\d{6}\.\d{4}\.[A-Z0-9]+)/i,
      isFinancial: true,
      scoreImpact: 1,
      fieldMapping: ["amount", "agent_msisdn", "balance", "txid"]
    },

    // 6A) Achat crédit
    {
      category: "Airtime/Data",
      subcategory: "Credit Purchase",
      regex: /Votre\s+achat\s+de\s+credit\s+Orange\s+de\s+([\d\s.,]+)\s*Ar\s+est\s+r[ée]ussi\.\s*Nouveau\s+Solde\s*([\d\s.,]+)\s*Ar\.\s*TransId\s*([A-Z0-9.]+)/i,
      isFinancial: true,
      scoreImpact: 0,
      fieldMapping: ["amount", "balance", "txid"]
    },

    // 6B) Recharge reçue
    {
      category: "Airtime/Data",
      subcategory: "Received Recharge",
      regex: /Votre\s+t[ée]l[ée]phone\s+a\s+[ée]t[ée]\s+recharg[ée]\s+de\s+([\d\s.,]+)\s*AR.*?venant\s+du\s+(0[2-9]\d{8})/i,
      isFinancial: true,
      scoreImpact: 1,
      fieldMapping: ["amount", "sender_msisdn"]
    },

    // 6C) Offres Be connect
    {
      category: "Airtime/Data",
      subcategory: "Be Connect Offer",
      regex: /Votre\s+achat\s+d'offre\s+Orange\s+Be\s+connect\s+([^ ]+)\s+de\s+([\d\s.,]+)\s*Ar.*?Nouveau\s+solde:\s*([\d\s.,]+)\s*Ar.*?Trans\s*id:\s*([A-Z0-9.]+)/i,
      isFinancial: true,
      scoreImpact: 0,
      fieldMapping: ["offer", "amount", "balance", "txid"]
    },

    // 7A) Annulation par l'utilisateur
    {
      category: "Transaction Failed",
      subcategory: "User Cancelled",
      regex: /La\s+transaction\s+a\s+echou[eé]\s+.*?Votre\s+choix\s+d.?annuler.*?ID\s+de\s+transaction:\s*([A-Z0-9.]+)/i,
      isFinancial: false,
      scoreImpact: -1,
      fieldMapping: ["txid"]
    },

    // 7B) Échec code PIN
    {
      category: "Transaction Failed",
      subcategory: "PIN Error",
      regex: /La\s+transaction\s+a\s+echou[eé].*?code\s+secret\s+saisi\s+est\s+incorrect.*?(?:Id|ID)\s+de\s+transaction:\s*([A-Z0-9.]+)/i,
      isFinancial: false,
      scoreImpact: -1,
      fieldMapping: ["txid"]
    },

    // 8) OTP / Connexion app
    {
      category: "Authentication",
      subcategory: "App Connection/OTP",
      regex: /(Connexion\s+application\s+Orange\s+Money\s+r[ée]ussie|<#>Orange\s+Money:\s+Verification\s+automatique)/i,
      isFinancial: false,
      scoreImpact: 0,
      fieldMapping: ["action"]
    }
  ];

  public classifyMessage(message: string): ClassificationResult {
    const cleanMessage = message.trim();

    for (const pattern of this.patterns) {
      const match = cleanMessage.match(pattern.regex);
      if (match) {
        // Map captured groups to named fields
        const extractedData: Record<string, string> = {};
        for (let i = 1; i < match.length; i++) {
          if (match[i] && pattern.fieldMapping[i - 1]) {
            extractedData[pattern.fieldMapping[i - 1]] = match[i].trim();
          }
        }

        return {
          category: pattern.category,
          subcategory: pattern.subcategory,
          extractedData: extractedData,
          isFinancial: pattern.isFinancial,
          score: this.calculateCreditScore(pattern, extractedData)
        };
      }
    }

    return {
      category: "Unknown",
      extractedData: {},
      isFinancial: false,
      score: 0
    };
  }

  private calculateCreditScore(pattern: RegexPattern, extractedData: Record<string, string>): number {
    let baseScore = pattern.scoreImpact * 10;

    if (extractedData.amount) {
      const amount = this.parseAmount(extractedData.amount);
      if (amount > 0) {
        const amountBonus = Math.min(Math.floor(amount / 10000), 5);
        baseScore += pattern.scoreImpact * amountBonus;
      }
    }

    if (extractedData.balance) {
      const balance = this.parseAmount(extractedData.balance);
      if (balance > 50000) baseScore += 2;
      else if (balance < 5000) baseScore -= 1;
    }

    return Math.max(-20, Math.min(20, baseScore));
  }

  private parseAmount(amountStr: string): number {
    const cleaned = amountStr.replace(/[^\d.,]/g, '');
    const normalized = cleaned.replace(/,/g, '.');
    return parseFloat(normalized) || 0;
  }

  public getCategoryStatistics(classifications: ClassificationResult[]): Record<string, any> {
    const stats = {
      total: classifications.length,
      byCategory: {} as Record<string, number>,
      financialTransactions: 0,
      averageScore: 0,
      totalScore: 0
    };

    classifications.forEach(classification => {
      stats.byCategory[classification.category] = (stats.byCategory[classification.category] || 0) + 1;
      
      if (classification.isFinancial) {
        stats.financialTransactions++;
      }
      
      stats.totalScore += classification.score;
    });

    stats.averageScore = stats.total > 0 ? stats.totalScore / stats.total : 0;

    return stats;
  }
}

export const smsClassifier = new SMSClassifier();