import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import NiaLogo from "@assets/nia-logo_1758888783680.png";
import { useWalletInterface } from "../services/wallets/useWalletInterface";
import { formatAccountId } from "../utils/hedera";
import { WalletSelectionDialog } from "./WalletSelectionDialog";
import { useAdmin } from "../contexts/AdminContext";
import { LogOut, User, Phone, Wallet, ChevronDown, Coins } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { accountId, walletInterface } = useWalletInterface();
  const { isAdmin, admin, logout: adminLogout } = useAdmin();
  const [location, setLocation] = useLocation();

  // Check if wallet is registered for profile display
  const { data: registrationCheck } = useQuery({
    queryKey: ["/api/registrations/wallet", accountId],
    enabled: !!accountId,
  });

  // Get real MGA balance from blockchain using Mirror Node API
  const { data: accountBalance } = useQuery({
    queryKey: ["/api/account", accountId, "balance"],
    enabled: !!accountId,
  });


  const isAlreadyRegistered = registrationCheck && typeof registrationCheck === 'object' && registrationCheck !== null && 'isRegistered' in registrationCheck ? (registrationCheck as any).isRegistered : false;
  
  // Extract MGA balance from blockchain response
  const mgaBalance = (accountBalance as any)?.mgaBalance ? parseInt((accountBalance as any).mgaBalance) : 0;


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
            <Link href="/">
              <img
                src={NiaLogo}
                alt="Nia Logo"
                className="h-8 w-8"
              />
            </Link>
            <Link href="/" className="text-xl font-semibold hover:text-primary-foreground/80 transition-colors">
              Nia
            </Link>
          </div>

          {/* User Navigation - Show when wallet is connected */}
          {accountId && !isAdmin && (
            <nav className="hidden md:flex items-center gap-6">
              <Link
                href="/claim-mga-tokens"
                className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                  location === "/claim-mga-tokens" ? "text-primary-foreground" : "text-primary-foreground/60"
                }`}
                data-testid="link-mga-tokens"
              >
                Manage tokenized mobile money
              </Link>
              <Link
                href="/credit-score"
                className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                  location === "/credit-score" ? "text-primary-foreground" : "text-primary-foreground/60"
                }`}
                data-testid="link-credit-score"
              >
                My credit score
              </Link>
            </nav>
          )}

          {/* Admin Navigation */}
          {isAdmin && (
            <nav className="hidden md:flex items-center gap-6">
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
                href="/admin/credit-score"
                className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                  location === "/admin/credit-score" ? "text-primary-foreground" : "text-primary-foreground/60"
                }`}
                data-testid="link-admin-credit-score"
              >
                Credit Score
              </Link>
              <Link
                href="/admin/withdrawal-requests"
                className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                  location === "/admin/withdrawal-requests" ? "text-primary-foreground" : "text-primary-foreground/60"
                }`}
                data-testid="link-admin-withdrawals"
              >
                Withdrawal Requests
              </Link>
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
              {/* Wallet connection - Always visible */}
              {accountId ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      className="h-8 px-3 text-primary-foreground hover:text-primary-foreground/80 hover:bg-primary-foreground/10"
                      data-testid="button-profile-menu"
                    >
                      <User className="h-4 w-4 mr-2" />
                      <span className="text-sm">
                        {formatAccountId(accountId)}
                      </span>
                      <ChevronDown className="h-3 w-3 ml-1" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64">
                    <DropdownMenuItem
                      onClick={() => {
                        if (!isAlreadyRegistered) {
                          setLocation("/registration");
                        }
                      }}
                      className={!isAlreadyRegistered ? "cursor-pointer" : "cursor-default"}
                      data-testid="menu-item-profile"
                    >
                      <User className="h-4 w-4 mr-2" />
                      <span>Mon Profil</span>
                      {!isAlreadyRegistered && (
                        <span className="ml-auto text-xs text-muted-foreground">Compléter</span>
                      )}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    
                    <div className="px-2 py-2 space-y-3">
                      {/* Wallet ID */}
                      <div className="flex items-center gap-2">
                        <Wallet className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-xs text-muted-foreground">ID Wallet</p>
                          <p className="text-sm font-medium">{formatAccountId(accountId)}</p>
                        </div>
                      </div>
                      
                      {/* MGA Balance */}
                      <div className="flex items-center gap-2">
                        <Coins className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-xs text-muted-foreground">Balance MGA</p>
                          <p className="text-sm font-medium">
                            {mgaBalance.toLocaleString()} MGA
                          </p>
                        </div>
                      </div>
                      
                      {/* Phone Number - Only show if registered */}
                      {(registrationCheck as any)?.registration?.phoneNumber && (
                        <div className="flex items-center gap-2">
                          <Phone className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <p className="text-xs text-muted-foreground">Téléphone</p>
                            <p className="text-sm font-medium">{(registrationCheck as any).registration.phoneNumber}</p>
                          </div>
                        </div>
                      )}
                    </div>
                    
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={handleDisconnectWallet}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      data-testid="menu-item-disconnect"
                    >
                      <LogOut className="h-4 w-4 mr-2" />
                      Disconnect
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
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