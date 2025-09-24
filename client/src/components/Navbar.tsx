import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import HBARLogo from "../assets/hbar-logo.svg";
import { useWalletInterface } from "../services/wallets/useWalletInterface";
import { formatAccountId } from "../utils/hedera";
import { WalletSelectionDialog } from "./WalletSelectionDialog";
import { useAdmin } from "../contexts/AdminContext";
import { LogOut } from "lucide-react";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { accountId, walletInterface } = useWalletInterface();
  const { isAdmin, admin, logout: adminLogout } = useAdmin();
  const [location, setLocation] = useLocation();
  
  // Show wallet and depositor features only on depositor routes
  const isDepositorRoute = location === '/registration' || location === '/claim-lp-tokens';
  const showWalletFeatures = isDepositorRoute || isAdmin;

  const handleConnect = async () => {
    setOpen(true);
  };

  const handleDisconnectWallet = async () => {
    try {
      await walletInterface?.disconnect();
    } catch (error) {
      console.error("Erreur lors de la déconnexion du wallet:", error);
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
          
          {/* Navigation Links - Only show when on relevant routes */}
          {showWalletFeatures && (
            <nav className="hidden md:flex items-center gap-6">
              {!isAdmin && isDepositorRoute && (
                <>
                  <Link 
                    href="/registration" 
                    className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                      location === "/registration" ? "text-primary-foreground" : "text-primary-foreground/60"
                    }`}
                    data-testid="link-registration"
                  >
                    Registration
                  </Link>
                  <Link 
                    href="/claim-lp-tokens" 
                    className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                      location === "/claim-lp-tokens" ? "text-primary-foreground" : "text-primary-foreground/60"
                    }`}
                    data-testid="link-claim-lp-tokens"
                  >
                    My LP Tokens
                  </Link>
                </>
              )}
              
              {isAdmin && (
                <>
                  <Link 
                    href="/admin/tokens" 
                    className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                      location === "/admin/tokens" ? "text-primary-foreground" : "text-primary-foreground/60"
                    }`}
                    data-testid="link-admin-tokens"
                  >
                    MGA Token
                  </Link>
                  <Link 
                    href="/admin/mobile-money-logs" 
                    className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                      location === "/admin/mobile-money-logs" ? "text-primary-foreground" : "text-primary-foreground/60"
                    }`}
                    data-testid="link-admin-mobile-money-logs"
                  >
                    Mobile Money Logs
                  </Link>
                  <Link 
                    href="/admin/lp-tokens" 
                    className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                      location === "/admin/lp-tokens" ? "text-primary-foreground" : "text-primary-foreground/60"
                    }`}
                    data-testid="link-admin-lp-tokens"
                  >
                    LP Tokens
                  </Link>
                </>
              )}
            </nav>
          )}
        </div>
        <div className="flex items-center gap-3">
          {isAdmin ? (
            <>
              <span className="text-sm text-primary-foreground/60">
                {admin?.email}
              </span>
              <Button
                variant="secondary"
                onClick={adminLogout}
                data-testid="button-admin-logout"
              >
                Logout
              </Button>
            </>
          ) : (
            <>
              {/* Only show admin button on home page or when not on depositor routes */}
              {location === '/' && (
                <Button
                  variant="ghost"
                  onClick={() => setLocation("/admin/login")}
                  className="text-primary-foreground hover:text-primary-foreground/80"
                  data-testid="button-admin-login"
                >
                  Admin
                </Button>
              )}
              
              {/* Only show wallet features on depositor routes */}
              {isDepositorRoute && (
                <>
                  {accountId ? (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-primary-foreground/80">
                        Connected: {formatAccountId(accountId)}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={handleDisconnectWallet}
                        className="h-8 w-8 text-primary-foreground hover:text-primary-foreground/80 hover:bg-primary-foreground/10"
                        data-testid="button-disconnect-wallet"
                      >
                        <LogOut className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="secondary"
                      onClick={handleConnect}
                      data-testid="button-connect-wallet"
                    >
                      Connect Wallet
                    </Button>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
      <WalletSelectionDialog 
        open={open} 
        setOpen={setOpen} 
        onClose={() => setOpen(false)} 
      />
    </nav>
  );
}