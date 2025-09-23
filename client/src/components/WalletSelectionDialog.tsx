import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { connectToMetamask } from "../services/wallets/metamask/metamaskClient";
import { openWalletConnectModal } from "../services/wallets/walletconnect/walletConnectClient";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import MetamaskLogo from "../assets/metamask-logo.svg";
import WalletConnectLogo from "../assets/walletconnect-logo.svg";

interface WalletSelectionDialogProps {
  open: boolean;
  setOpen: (value: boolean) => void;
  onClose: () => void;
}

export const WalletSelectionDialog = (props: WalletSelectionDialogProps) => {
  const { onClose, open, setOpen } = props;
  const { toast } = useToast();
  const [isConnecting, setIsConnecting] = useState<string | null>(null);

  const handleMetamaskConnect = async () => {
    if (isConnecting) return;
    
    setIsConnecting("metamask");
    try {
      await connectToMetamask();
      setOpen(false);
    } catch (error: any) {
      toast({
        title: "MetaMask Connection Failed",
        description: error.message || "Failed to connect to MetaMask",
        variant: "destructive",
      });
    } finally {
      setIsConnecting(null);
    }
  };

  const handleWalletConnectConnect = async () => {
    if (isConnecting) return;
    
    setIsConnecting("walletconnect");
    try {
      await openWalletConnectModal();
      setOpen(false);
    } catch (error: any) {
      toast({
        title: "WalletConnect Connection Failed", 
        description: error.message || "Failed to connect to WalletConnect",
        variant: "destructive",
      });
    } finally {
      setIsConnecting(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md" data-testid="dialog-wallet-selection">
        <DialogHeader>
          <DialogTitle>Connect Wallet</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3 p-4">
          <Button
            variant="default"
            onClick={handleWalletConnectConnect}
            disabled={isConnecting !== null}
            className="flex items-center gap-2 w-full"
            data-testid="button-walletconnect"
          >
            <img
              src={WalletConnectLogo}
              alt="walletconnect logo"
              className="w-6 h-6"
            />
            {isConnecting === "walletconnect" ? "Connecting..." : "WalletConnect"}
          </Button>
          <Button
            variant="default"
            onClick={handleMetamaskConnect}
            disabled={isConnecting !== null}
            className="flex items-center gap-2 w-full"
            data-testid="button-metamask"
          >
            <img
              src={MetamaskLogo}
              alt="metamask logo"
              className="w-6 h-6"
            />
            {isConnecting === "metamask" ? "Connecting..." : "Metamask"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};