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

  // Get MGA claims to calculate balance
  const { data: mgaClaimsData } = useQuery({
    queryKey: ["/api/mga-claims/phone", registrationCheck?.registration?.phoneNumber],
    enabled: !!registrationCheck?.registration?.phoneNumber,
  });


  const isAlreadyRegistered = registrationCheck && typeof registrationCheck === 'object' && registrationCheck !== null && 'isRegistered' in registrationCheck ? (registrationCheck as any).isRegistered : false;

  // Show wallet and depositor features only on depositor routes
  const isDepositorRoute = location === '/registration' || location === '/claim-mga-tokens';
  const showWalletFeatures = isDepositorRoute || isAdmin;

  // Determine which depositor links to show based on registration status and wallet connection
  const showRegistrationLink = location === '/registration' || (location === '/claim-mga-tokens' && accountId && !isAlreadyRegistered);
  const showMgaTokensLink = (location === '/claim-mga-tokens' && accountId) || (location === '/registration' && accountId && isAlreadyRegistered);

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

  // Component to display profile information
  const ProfileSpace = () => {
    const registration = registrationCheck && typeof registrationCheck === 'object' && 'registration' in registrationCheck 
      ? (registrationCheck as any).registration 
      : null;

    if (!accountId || !registration) return null;

    return (
      <div className="flex items-center gap-3 px-3 py-2 rounded-md bg-primary-foreground/10">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-primary-foreground/60" />
          <div className="flex flex-col text-xs">
            <div className="flex items-center gap-1">
              <Wallet className="h-3 w-3 text-primary-foreground/60" />
              <span className="text-primary-foreground/80">
                {formatAccountId(accountId)}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Phone className="h-3 w-3 text-primary-foreground/60" />
              <span className="text-primary-foreground/80">
                {registration.phoneNumber}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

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

          {/* Main Navigation - Always visible */}
          <nav className="hidden md:flex items-center gap-6">
            <Link
              href="/depositor"
              className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                location.startsWith("/depositor") ? "text-primary-foreground" : "text-primary-foreground/60"
              }`}
              data-testid="link-depositor"
            >
              Dépôts MGA
            </Link>
          </nav>

          {/* Navigation Links - Only show when on relevant routes */}
          {showWalletFeatures && (
            <nav className="hidden md:flex items-center gap-6">
              {!isAdmin && isDepositorRoute && (
                <>
                  {showRegistrationLink && (
                    <Link
                      href="/registration"
                      className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                        location === "/registration" ? "text-primary-foreground" : "text-primary-foreground/60"
                      }`}
                      data-testid="link-registration"
                    >
                      Registration
                    </Link>
                  )}
                  {showMgaTokensLink && (
                    <Link
                      href="/claim-mga-tokens"
                      className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                        location === "/claim-mga-tokens" ? "text-primary-foreground" : "text-primary-foreground/60"
                      }`}
                      data-testid="link-claim-mga-tokens"
                    >
                      Mes MGA Tokens
                    </Link>
                  )}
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
                    href="/admin/credit-score"
                    className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                      location === "/admin/credit-score" ? "text-primary-foreground" : "text-primary-foreground/60"
                    }`}
                    data-testid="link-admin-credit-score"
                  >
                    Credit Score
                  </Link>
                </>
              )}
            </nav>
          )}
        </div>
        <div className="flex items-center gap-3">
          {/* Profile Space - Show when user is connected and registered */}
          <ProfileSpace />
          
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
              {/* Admin button removed from home page since there's already "I am an Admin" card */}

              {/* Show wallet features on depositor routes */}
              {isDepositorRoute && (
                <>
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
                        <DropdownMenuLabel>Mon Profil</DropdownMenuLabel>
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
                                {mgaClaimsData?.claims 
                                  ? `${mgaClaimsData.claims
                                      .filter((claim: any) => claim.status === "claimed")
                                      .reduce((sum: number, claim: any) => sum + parseInt(claim.mgaAmount), 0)
                                      .toLocaleString()} MGA`
                                  : "0 MGA"
                                }
                              </p>
                            </div>
                          </div>
                          
                          {/* Phone Number */}
                          {registrationCheck?.registration?.phoneNumber && (
                            <div className="flex items-center gap-2">
                              <Phone className="h-4 w-4 text-muted-foreground" />
                              <div>
                                <p className="text-xs text-muted-foreground">Téléphone</p>
                                <p className="text-sm font-medium">{registrationCheck.registration.phoneNumber}</p>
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