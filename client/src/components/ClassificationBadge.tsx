import { Badge } from "@/components/ui/badge";
import { 
  ArrowDownLeft, 
  ArrowUpRight, 
  Building2, 
  ShoppingCart, 
  Smartphone, 
  XCircle, 
  Shield,
  HelpCircle,
  Banknote,
  CreditCard
} from "lucide-react";

interface ClassificationBadgeProps {
  category: string | null;
  subcategory?: string | null;
  isFinancial?: boolean | null;
  creditScore?: number | null;
  size?: "sm" | "default" | "lg";
}

interface CategoryConfig {
  label: string;
  variant: "default" | "secondary" | "destructive" | "outline";
  icon: any;
  description: string;
}

const categoryConfigs: Record<string, CategoryConfig> = {
  "Bank to Wallet": {
    label: "Virement Bancaire",
    variant: "default",
    icon: Building2,
    description: "Virement depuis une banque"
  },
  "P2P Incoming": {
    label: "Transfert Entrant",
    variant: "default", 
    icon: ArrowDownLeft,
    description: "Transfert d'argent entrant"
  },
  "P2P Outgoing": {
    label: "Transfert Envoyé",
    variant: "secondary",
    icon: ArrowUpRight,
    description: "Transfert d'argent envoyé"
  },
  "Merchant Payment": {
    label: "Paiement Marchand",
    variant: "outline",
    icon: ShoppingCart,
    description: "Paiement chez un marchand"
  },
  "Cash In": {
    label: "Dépôt Espèces",
    variant: "default",
    icon: Banknote,
    description: "Dépôt d'argent en agence"
  },
  "Airtime": {
    label: "Recharge",
    variant: "secondary",
    icon: Smartphone,
    description: "Recharge téléphonique"
  },
  "Data": {
    label: "Internet",
    variant: "secondary", 
    icon: Smartphone,
    description: "Achat de forfait internet"
  },
  "Transaction Failed": {
    label: "Échec",
    variant: "destructive",
    icon: XCircle,
    description: "Transaction échouée"
  },
  "Authentication": {
    label: "Authentification",
    variant: "outline",
    icon: Shield,
    description: "Connexion ou OTP"
  }
};

export default function ClassificationBadge({ 
  category, 
  subcategory, 
  isFinancial, 
  creditScore,
  size = "default" 
}: ClassificationBadgeProps) {
  if (!category) {
    return (
      <Badge variant="outline" data-testid="badge-classification-unknown">
        <HelpCircle className="w-3 h-3 mr-1" />
        Non classifié
      </Badge>
    );
  }

  const config = categoryConfigs[category];
  if (!config) {
    return (
      <Badge variant="outline" data-testid="badge-classification-unknown">
        <HelpCircle className="w-3 h-3 mr-1" />
        {category}
      </Badge>
    );
  }

  const Icon = config.icon;
  
  // Determine badge variant based on credit score for financial transactions
  let badgeVariant = config.variant;
  if (isFinancial && creditScore !== null && creditScore !== undefined) {
    if (creditScore > 5) {
      badgeVariant = "default"; // Positive score - green
    } else if (creditScore < -5) {
      badgeVariant = "destructive"; // Negative score - red
    } else {
      badgeVariant = "secondary"; // Neutral score - gray
    }
  }

  const badgeText = subcategory && subcategory !== category 
    ? `${config.label} - ${subcategory}`
    : config.label;

  return (
    <div className="flex items-center gap-1" data-testid={`classification-badge-${category.toLowerCase().replace(/\s+/g, '-')}`}>
      <Badge variant={badgeVariant} className="flex items-center gap-1">
        <Icon className="w-3 h-3" />
        <span>{badgeText}</span>
      </Badge>
      
      {/* Show credit score for financial transactions */}
      {isFinancial && creditScore !== null && creditScore !== undefined && (
        <Badge 
          variant={creditScore > 0 ? "default" : creditScore < 0 ? "destructive" : "secondary"}
          className="ml-1"
          data-testid={`credit-score-badge-${creditScore}`}
        >
          {creditScore > 0 ? "+" : ""}{creditScore}
        </Badge>
      )}
      
      {/* Financial indicator */}
      {isFinancial && (
        <div title="Transaction financière">
          <CreditCard className="w-3 h-3 text-green-600" />
        </div>
      )}
    </div>
  );
}