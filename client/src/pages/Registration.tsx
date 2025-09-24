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
import { CheckCircle, Wallet, Phone, UserPlus, LogIn, ArrowLeft } from "lucide-react";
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
  const [showChoice, setShowChoice] = useState(true);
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

  // If showing initial choice, render the choice interface
  if (showChoice) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <div className="container mx-auto px-4 py-16">
          <div className="text-center mb-16">
            <Button
              variant="ghost"
              onClick={() => setLocation('/')}
              className="mb-8 text-gray-600 hover:text-gray-800"
              data-testid="button-back-home"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Home
            </Button>
            <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
              Depositor Portal
            </h1>
            <p className="text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
              Choose your account status to continue
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {/* Existing Account Card */}
            <Card className="group hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-2 border-2 hover:border-green-500">
              <CardHeader className="text-center pb-4">
                <div className="w-20 h-20 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:bg-green-500 transition-colors duration-300">
                  <LogIn className="w-10 h-10 text-green-600 dark:text-green-400 group-hover:text-white" />
                </div>
                <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">
                  I have an existing account
                </CardTitle>
              </CardHeader>
              <CardContent className="text-center space-y-6">
                <p className="text-gray-600 dark:text-gray-300 text-lg">
                  I already deposited Mobile Money and want to claim my LP tokens
                </p>
                
                <div className="space-y-3 text-sm text-gray-500 dark:text-gray-400">
                  <div className="flex items-center justify-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    <span>Connect my wallet</span>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    <span>View my LP tokens</span>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    <span>Claim pending tokens</span>
                  </div>
                </div>

                <Button 
                  onClick={() => setLocation('/claim-lp-tokens')}
                  className="w-full py-3 text-lg font-semibold bg-green-600 hover:bg-green-700"
                  data-testid="button-existing-account"
                >
                  Access My Account
                </Button>
              </CardContent>
            </Card>

            {/* New Account Card */}
            <Card className="group hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-2 border-2 hover:border-blue-500">
              <CardHeader className="text-center pb-4">
                <div className="w-20 h-20 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:bg-blue-500 transition-colors duration-300">
                  <UserPlus className="w-10 h-10 text-blue-600 dark:text-blue-400 group-hover:text-white" />
                </div>
                <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">
                  I want to create an account
                </CardTitle>
              </CardHeader>
              <CardContent className="text-center space-y-6">
                <p className="text-gray-600 dark:text-gray-300 text-lg">
                  I want to register for the first time and start earning LP tokens
                </p>
                
                <div className="space-y-3 text-sm text-gray-500 dark:text-gray-400">
                  <div className="flex items-center justify-center gap-2">
                    <Wallet className="w-4 h-4" />
                    <span>Connect wallet</span>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <Phone className="w-4 h-4" />
                    <span>Register phone number</span>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <UserPlus className="w-4 h-4" />
                    <span>Complete registration</span>
                  </div>
                </div>

                <Button 
                  onClick={() => setShowChoice(false)}
                  className="w-full py-3 text-lg font-semibold bg-blue-600 hover:bg-blue-700"
                  data-testid="button-create-account"
                >
                  Start Registration
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Footer Info */}
          <div className="text-center mt-16 text-gray-500 dark:text-gray-400">
            <p className="text-sm">
              💰 Deposit Mobile Money • 🪙 Earn LP tokens • 📊 Track your investments
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Original registration form
  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <div className="space-y-6">
        <div className="text-center">
          <Button
            variant="ghost"
            onClick={() => setShowChoice(true)}
            className="mb-4 text-gray-600 hover:text-gray-800"
            data-testid="button-back-choice"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Choice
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