import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useWalletInterface } from "../services/wallets/useWalletInterface";
import { WalletSelectionDialog } from "../components/WalletSelectionDialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { CheckCircle, Wallet, Phone, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";

const registrationSchema = z.object({
  phoneNumber: z.string()
    .min(1, "Le numéro de téléphone est obligatoire")
    .regex(/^[\+]?[1-9][\d]{0,15}$/, "Format de téléphone invalide"),
  hederaAccountId: z.string()
    .min(1, "L'Account ID Hedera ou adresse EVM est obligatoire")
    .refine((value) => {
      // Accept both Hedera Account ID (0.0.x) and EVM address (0x...)
      const accountIdPattern = /^0\.0\.[0-9]+$/;
      const evmAddressPattern = /^0x[a-fA-F0-9]{40}$/;
      return accountIdPattern.test(value) || evmAddressPattern.test(value);
    }, "Format invalide. Utilisez un Account ID Hedera (0.0.123456) ou une adresse EVM (0x...)")
});

type RegistrationForm = z.infer<typeof registrationSchema>;

export default function Registration() {
  const [walletDialogOpen, setWalletDialogOpen] = useState(false);
  const { accountId } = useWalletInterface();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const form = useForm<RegistrationForm>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      phoneNumber: "",
      hederaAccountId: ""
    }
  });

  // Check if wallet is already registered
  const { data: registrationCheck, isLoading: checkingRegistration } = useQuery({
    queryKey: ["/api/registrations/wallet", accountId],
    enabled: !!accountId,
  });

  const registrationMutation = useMutation({
    mutationFn: async (data: { walletAddress: string; phoneNumber: string; hederaAccountId: string }) => {
      const response = await apiRequest("POST", "/api/registrations", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Registration Successful!",
        description: "Your wallet has been successfully registered.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/registrations/wallet", accountId] });
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Registration Error",
        description: error.message || "Registration failed",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: RegistrationForm) => {
    if (!accountId) {
      toast({
        title: "Wallet Not Connected",
        description: "Please connect your wallet before registering",
        variant: "destructive",
      });
      return;
    }

    registrationMutation.mutate({
      walletAddress: accountId,
      phoneNumber: data.phoneNumber,
      hederaAccountId: data.hederaAccountId,
    });
  };

  const isAlreadyRegistered = registrationCheck && typeof registrationCheck === 'object' && registrationCheck !== null && 'isRegistered' in registrationCheck ? (registrationCheck as any).isRegistered : false;

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <div className="space-y-6">
        <div className="text-center">
          <Button
            variant="ghost"
            onClick={() => setLocation('/depositor')}
            className="mb-4 text-gray-600 hover:text-gray-800"
            data-testid="button-back-depositor"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Depositor Choice
          </Button>
          <h1 className="text-3xl font-bold">Registration</h1>
          <p className="text-muted-foreground mt-2">
            Connect your wallet and enter your phone number to register
          </p>
        </div>

        {/* Wallet Connection Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="w-5 h-5" />
              Wallet Connection
            </CardTitle>
            <CardDescription>
              Connect your Hedera wallet to start registration
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!accountId ? (
              <Button 
                onClick={() => setWalletDialogOpen(true)}
                className="w-full"
                data-testid="button-connect-wallet"
              >
                Connect Wallet
              </Button>
            ) : (
              <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <div>
                  <p className="font-medium text-green-800 dark:text-green-200">
                    Wallet Connected
                  </p>
                  <p className="text-sm text-green-600 dark:text-green-300 font-mono">
                    {accountId}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Registration Status or Form */}
        {accountId && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Phone className="w-5 h-5" />
                Registration Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              {checkingRegistration ? (
                <div className="text-center py-4">
                  <p className="text-muted-foreground">Checking registration status...</p>
                </div>
              ) : isAlreadyRegistered ? (
                <div className="text-center py-4 space-y-3">
                  <CheckCircle className="w-12 h-12 text-green-600 mx-auto" />
                  <div>
                    <h3 className="text-lg font-semibold text-green-800 dark:text-green-200">
                      Already Registered!
                    </h3>
                    <p className="text-muted-foreground">
                      This wallet address is already registered in the system.
                    </p>
                    {registrationCheck && typeof registrationCheck === 'object' && registrationCheck !== null && 'registration' in registrationCheck && (registrationCheck as any).registration && (
                      <p className="text-sm text-muted-foreground mt-2">
                        Phone: {(registrationCheck as any).registration.phoneNumber}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <FormField
                      control={form.control}
                      name="phoneNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone Number</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="+33123456789"
                              {...field}
                              data-testid="input-phone"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="hederaAccountId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Hedera Account ID or EVM Address</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="0.0.123456 ou 0x1234..."
                              {...field}
                              data-testid="input-hedera-account"
                            />
                          </FormControl>
                          <FormMessage />
                          <p className="text-xs text-muted-foreground">
                            📝 Your Hedera Account ID (0.0.x) or EVM address (0x...). The address will be automatically resolved.
                          </p>
                        </FormItem>
                      )}
                    />

                    <Button
                      type="submit"
                      className="w-full"
                      disabled={registrationMutation.isPending}
                      data-testid="button-submit-registration"
                    >
                      {registrationMutation.isPending ? "Registering..." : "Register"}
                    </Button>
                  </form>
                </Form>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <WalletSelectionDialog
        open={walletDialogOpen}
        setOpen={setWalletDialogOpen}
        onClose={() => setWalletDialogOpen(false)}
      />
    </div>
  );
}