import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import TokenManagement from "@/pages/TokenManagement";
import MobileMoneyLogs from "@/pages/MobileMoneyLogs";
import LpTokenManagement from "@/pages/LpTokenManagement";
import ClaimLpTokens from "@/pages/ClaimLpTokens";
import ClaimMgaTokens from "@/pages/ClaimMgaTokens";
import RedeemLpTokens from "@/pages/RedeemLpTokens";
import Registration from "@/pages/Registration";
import DepositorChoice from "@/pages/DepositorChoice";
import AdminLogin from "@/pages/AdminLogin";
import CreditScore from "@/pages/CreditScore";
import DepositorCreditScore from "@/pages/DepositorCreditScore";
import Marketplace from "@/pages/Marketplace";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AdminRoute from "@/components/AdminRoute";
import { AllWalletsProvider } from "./services/wallets/AllWalletsProvider";
import { AdminProvider } from "./contexts/AdminContext";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/depositor" component={DepositorChoice} />
      <Route path="/depositor/credit-score" component={DepositorCreditScore} />
      <Route path="/registration" component={Registration} />
      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin/tokens">
        <AdminRoute>
          <TokenManagement />
        </AdminRoute>
      </Route>
      <Route path="/admin/mobile-money-logs">
        <AdminRoute>
          <MobileMoneyLogs />
        </AdminRoute>
      </Route>
      <Route path="/admin/lp-tokens">
        <AdminRoute>
          <LpTokenManagement />
        </AdminRoute>
      </Route>
      <Route path="/admin/credit-score">
        <AdminRoute>
          <CreditScore />
        </AdminRoute>
      </Route>
      <Route path="/claim-lp-tokens" component={ClaimMgaTokens} />
      <Route path="/claim-mga-tokens" component={ClaimMgaTokens} />
      <Route path="/redeem-lp-tokens" component={RedeemLpTokens} />
      <Route path="/marketplace" component={Marketplace} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AdminProvider>
          <AllWalletsProvider>
            <div className="min-h-screen flex flex-col">
              <Navbar />
              <main className="flex-1">
                <Router />
              </main>
              <Footer />
            </div>
            <Toaster />
          </AllWalletsProvider>
        </AdminProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;