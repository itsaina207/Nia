import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import HBARLogo from "../assets/hbar-logo.svg";
import { useWalletInterface } from "../services/wallets/useWalletInterface";
import { formatAccountId } from "../utils/hedera";
import { WalletSelectionDialog } from "./WalletSelectionDialog";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { accountId, walletInterface } = useWalletInterface();
  const [location] = useLocation();

  const handleConnect = async () => {
    if (accountId) {
      walletInterface?.disconnect();
    } else {
      setOpen(true);
    }
  };

  useEffect(() => {
    if (accountId) {
      setOpen(false);
    }
  }, [accountId]);

  return (
    <nav className="bg-primary text-primary-foreground">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-3">
            <img 
              src={HBARLogo} 
              alt="An upper case H with a line through the top" 
              className="w-8 h-8" 
            />
            <h1 className="text-xl font-semibold">Nia</h1>
          </div>
          
          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-6">
            <Link 
              href="/" 
              className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                location === "/" ? "text-primary-foreground" : "text-primary-foreground/60"
              }`}
              data-testid="link-home"
            >
              Transfer HBAR
            </Link>
            <Link 
              href="/tokens" 
              className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                location === "/tokens" ? "text-primary-foreground" : "text-primary-foreground/60"
              }`}
              data-testid="link-tokens"
            >
              MGA Token
            </Link>
            <Link 
              href="/mobile-money-logs" 
              className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                location === "/mobile-money-logs" ? "text-primary-foreground" : "text-primary-foreground/60"
              }`}
              data-testid="link-mobile-money-logs"
            >
              Mobile Money Logs
            </Link>
            <Link 
              href="/inscription" 
              className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                location === "/inscription" ? "text-primary-foreground" : "text-primary-foreground/60"
              }`}
              data-testid="link-inscription"
            >
              Inscription
            </Link>
          </nav>
        </div>
        <Button
          variant="secondary"
          onClick={handleConnect}
          data-testid="button-connect-wallet"
        >
          {accountId ? `Connected: ${formatAccountId(accountId)}` : 'Connect Wallet'}
        </Button>
      </div>
      <WalletSelectionDialog 
        open={open} 
        setOpen={setOpen} 
        onClose={() => setOpen(false)} 
      />
    </nav>
  );
}