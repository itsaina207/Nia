import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import NiaLogo from "@assets/nia-logo_1758888783680.png";
import { useWalletInterface } from "../services/wallets/useWalletInterface";
import { formatAccountId } from "../utils/hedera";
import { WalletSelectionDialog } from "./WalletSelectionDialog";
import { useAdmin } from "../contexts/AdminContext";
import { LogOut, User, Phone, Wallet } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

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

  // Check if wallet has claimed LP tokens for redeem functionality
  const { data: lpTokenClaims } = useQuery({
    queryKey: ["/api/lp-token-claims/wallet", accountId],
    enabled: !!accountId && registrationCheck && typeof registrationCheck === 'object' && 'isRegistered' in registrationCheck && (registrationCheck as any).isRegistered,
  });

  const isAlreadyRegistered = registrationCheck && typeof registrationCheck === 'object' && registrationCheck !== null && 'isRegistered' in registrationCheck ? (registrationCheck as any).isRegistered : false;
  const hasClaimedTokens = lpTokenClaims && typeof lpTokenClaims === 'object' && lpTokenClaims !== null && 'claims' in lpTokenClaims && Array.isArray((lpTokenClaims as any).claims) && (lpTokenClaims as any).claims.length > 0;

  // Show wallet and depositor features only on depositor routes
  const isDepositorRoute = location === '/registration' || location === '/claim-lp-tokens' || location === '/redeem-lp-tokens';
  const isMarketplaceRoute = location === '/marketplace';
  const showWalletFeatures = isDepositorRoute || isMarketplaceRoute || isAdmin;

  // Determine which depositor links to show based on registration status and wallet connection
  const showRegistrationLink = location === '/registration' || (location === '/claim-lp-tokens' && accountId && !isAlreadyRegistered);
  const showLpTokensLink = (location === '/claim-lp-tokens' && accountId) || (location === '/registration' && accountId && isAlreadyRegistered) || (location === '/redeem-lp-tokens' && accountId);
  const showRedeemLink = (location === '/redeem-lp-tokens' && accountId && hasClaimedTokens) || (location === '/claim-lp-tokens' && accountId && hasClaimedTokens);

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
              href="/marketplace"
              className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                location === "/marketplace" ? "text-primary-foreground" : "text-primary-foreground/60"
              }`}
              data-testid="link-marketplace"
            >
              Marketplace
            </Link>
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
                  {showLpTokensLink && (
                    <Link
                      href="/claim-lp-tokens"
                      className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                        location === "/claim-lp-tokens" ? "text-primary-foreground" : "text-primary-foreground/60"
                      }`}
                      data-testid="link-claim-mga-tokens"
                    >
                      Mes MGA Tokens
                    </Link>
                  )}
                  {showRedeemLink && (
                    <Link
                      href="/redeem-lp-tokens"
                      className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                        location === "/redeem-lp-tokens" ? "text-primary-foreground" : "text-primary-foreground/60"
                      }`}
                      data-testid="link-redeem-lp-tokens"
                    >
                      Redeem LP Tokens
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
                    href="/admin/lp-tokens"
                    className={`text-sm font-medium transition-colors hover:text-primary-foreground/80 ${
                      location === "/admin/lp-tokens" ? "text-primary-foreground" : "text-primary-foreground/60"
                    }`}
                    data-testid="link-admin-lp-tokens"
                  >
                    LP Tokens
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

              {/* Show wallet features on depositor routes and marketplace */}
              {(isDepositorRoute || isMarketplaceRoute) && (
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