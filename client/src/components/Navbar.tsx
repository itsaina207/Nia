import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import HBARLogo from "../assets/hbar-logo.svg";
import { useWalletInterface } from "../services/wallets/useWalletInterface";
import { formatAccountId } from "../utils/hedera";
import { WalletSelectionDialog } from "./WalletSelectionDialog";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { accountId, walletInterface } = useWalletInterface();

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
        <div className="flex items-center gap-3">
          <img 
            src={HBARLogo} 
            alt="An upper case H with a line through the top" 
            className="w-8 h-8" 
          />
          <h1 className="text-xl font-semibold">Happy Building</h1>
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