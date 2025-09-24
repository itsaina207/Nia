import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import TokenManagement from "@/pages/TokenManagement";
import MobileMoneyLogs from "@/pages/MobileMoneyLogs";
import Registration from "@/pages/Registration";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { AllWalletsProvider } from "./services/wallets/AllWalletsProvider";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/tokens" component={TokenManagement} />
      <Route path="/mobile-money-logs" component={MobileMoneyLogs} />
      <Route path="/inscription" component={Registration} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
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
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;