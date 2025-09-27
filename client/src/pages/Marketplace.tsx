import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AccountId } from "@hashgraph/sdk";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Search, DollarSign, Clock, Users, TrendingUp, Shield, AlertTriangle, ExternalLink, Briefcase, User } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { useWalletInterface } from "../services/wallets/useWalletInterface";

interface JobCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
  createdAt: string;
}

interface Job {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  budget: number;
  deadline: string;
  clientWallet: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  escrowContractId?: string;
  escrowContract?: {
    id: string;
    transactionId?: string;
    status: string;
    amount: string;
    fundedAt?: string;
    releasedAt?: string;
    freelancerDelivered?: boolean;
    clientApproved?: boolean;
    freelancerWallet?: string;
  };
}

// Form schema for creating jobs
const createJobFormSchema = z.object({
  title: z.string().min(5, "Le titre doit faire au moins 5 caractères"),
  description: z.string().min(20, "La description doit faire au moins 20 caractères"),
  categoryId: z.string().min(1, "Veuillez sélectionner une catégorie"),
  budget: z.string().min(1, "Budget requis"),
  deadline: z.string().min(1, "Date limite requise"),
  clientWallet: z.string().default("0.0.example"),
  status: z.string().default("open")
});

type CreateJobFormData = z.infer<typeof createJobFormSchema>;

// Form schema for creating bids
const createBidFormSchema = z.object({
  proposedPrice: z.string().min(1, "Prix proposé requis"),
  message: z.string().min(10, "Message doit faire au moins 10 caractères"),
  estimatedDuration: z.string().min(1, "Durée estimée requise"),
});

type CreateBidFormData = z.infer<typeof createBidFormSchema>;

// Helper function to create Hedera explorer links
const getExplorerLink = (type: 'transaction' | 'account' | 'schedule', id: string) => {
  const baseUrl = 'https://hashscan.io/testnet';
  
  switch (type) {
    case 'transaction':
      return `${baseUrl}/transaction/${id}`;
    case 'account':
      return `${baseUrl}/account/${id}`;
    case 'schedule':
      return `${baseUrl}/transaction/${id}`;
    default:
      return `${baseUrl}`;
  }
};

export default function Marketplace() {
  const { toast } = useToast();
  const { accountId, walletInterface } = useWalletInterface();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false);
  const [isBidDialogOpen, setIsBidDialogOpen] = useState(false);
  const [selectedJobForBid, setSelectedJobForBid] = useState<Job | null>(null);
  const [jobBids, setJobBids] = useState<any[]>([]);
  const [escrowModalOpen, setEscrowModalOpen] = useState(false);
  const [pendingJob, setPendingJob] = useState<any>(null);
  const [isDepositing, setIsDepositing] = useState(false);
  const [activeTab, setActiveTab] = useState<"client" | "freelancer">("freelancer");

  // Fetch categories
  const { data: categoriesData, isLoading: categoriesLoading } = useQuery({
    queryKey: ["/api/marketplace/categories"],
    staleTime: 5 * 60 * 1000
  });

  // Fetch jobs with filters
  const { data: jobsData, isLoading: jobsLoading } = useQuery({
    queryKey: ["/api/marketplace/jobs", selectedCategory === "all" ? undefined : selectedCategory],
    staleTime: 30 * 1000
  });

  const categories: JobCategory[] = (categoriesData as any)?.categories || [];
  const jobs: Job[] = (jobsData as any)?.jobs || [];

  // Form for creating jobs
  const createJobForm = useForm<CreateJobFormData>({
    resolver: zodResolver(createJobFormSchema),
    defaultValues: {
      title: "",
      description: "",
      categoryId: "",
      budget: "",
      deadline: "",
      clientWallet: accountId || "", // Use connected wallet
      status: "open"
    }
  });

  // Form for creating bids
  const createBidForm = useForm<CreateBidFormData>({
    resolver: zodResolver(createBidFormSchema),
    defaultValues: {
      proposedPrice: "",
      message: "",
      estimatedDuration: "",
    }
  });

  // Filter jobs by search query
  const filteredJobs = jobs.filter(job =>
    job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    job.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "open": return "default" as const;
      case "in_progress": return "secondary" as const;
      case "completed": return "outline" as const;
      case "cancelled": return "destructive" as const;
      default: return "default" as const;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "open": return "Ouvert";
      case "in_progress": return "En cours";
      case "completed": return "Terminé";
      case "cancelled": return "Annulé";
      default: return status;
    }
  };

  const handleCreateJob = async (data: CreateJobFormData) => {
    // Check if wallet is connected
    if (!accountId) {
      toast({
        title: "Wallet Required",
        description: "Please connect your wallet to create a job",
        variant: "destructive"
      });
      // Wallet connection is handled in navbar
      return;
    }

    try {
      const response = await fetch("/api/marketplace/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          clientWallet: accountId, // Use connected wallet address
          budget: data.budget, // Keep as string
          deadline: data.deadline // Keep as string, server will handle conversion
        })
      });

      if (!response.ok) {
        throw new Error("Erreur lors de la création de la mission");
      }

      const result = await response.json();
      
      if (result.success) {
        if (result.requiresEscrowDeposit) {
          // Show escrow modal
          setPendingJob(result);
          setEscrowModalOpen(true);
          setIsCreateDialogOpen(false);
          createJobForm.reset();
          toast({
            title: "Mission créée !",
            description: "Veuillez maintenant déposer les fonds en escrow pour publier votre mission.",
          });
        } else {
          toast({
            title: "Mission créée avec succès",
            description: "Votre mission a été publiée sur la marketplace"
          });
          setIsCreateDialogOpen(false);
          createJobForm.reset();
        }
        
        // Refresh the jobs list
        queryClient.invalidateQueries({ queryKey: ["/api/marketplace/jobs"] });
      } else {
        throw new Error(result.error);
      }
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive"
      });
    }
  };

  const handleEscrowDeposit = async () => {
    if (!pendingJob || !accountId || !walletInterface) {
      console.log("⚠️ Escrow deposit blocked - missing requirements:", {
        pendingJob: !!pendingJob,
        accountId: !!accountId,
        walletInterface: !!walletInterface
      });
      return;
    }

    setIsDepositing(true);
    
    try {
      console.log(`💰 Creating REAL escrow with user's wallet: ${accountId}`);
      console.log(`💰 Amount: ${pendingJob.depositAmount} HBAR`);
      console.log(`👨‍💻 Freelancer: ${pendingJob.job.clientWallet}`);
      
      console.log("🔄 Calling walletInterface.createEscrowDeposit...");
      const escrowResult = await walletInterface.createEscrowDeposit(
        AccountId.fromString(pendingJob.job.clientWallet), // Freelancer address (temporary)  
        parseFloat(pendingJob.depositAmount), // Amount in HBAR
        pendingJob.job.id // Job ID
      );
      
      console.log("✅ Escrow transaction created:", escrowResult);

      console.log("🔄 Notifying backend about escrow...");
      const response = await fetch("/api/marketplace/escrow/deposit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: pendingJob.job.id,
          clientWallet: accountId,
          amount: pendingJob.depositAmount,
          scheduleId: escrowResult.scheduleId,
          transactionId: escrowResult.transactionId,
          userPaid: true // Flag indicating user paid with their wallet
        })
      });

      const result = await response.json();
      console.log("📥 Backend response:", result);
      
      if (result.success) {
        toast({
          title: "✅ Escrow créé avec votre wallet !",
          description: `Transaction ID: ${escrowResult.transactionId}`,
        });
        setEscrowModalOpen(false);
        setPendingJob(null);
        
        // Refresh the jobs list
        queryClient.invalidateQueries({ queryKey: ["/api/marketplace/jobs"] });
      } else {
        throw new Error(result.error || "Erreur backend inconnue");
      }
    } catch (error: any) {
      console.error("❌ Escrow création error:", error);
      toast({
        title: "Erreur de dépôt escrow",
        description: error.message || "Échec du dépôt. Vérifiez votre solde HBAR.",
        variant: "destructive"
      });
    } finally {
      setIsDepositing(false);
    }
  };

  // Handle deliver work action
  const handleDeliverWork = async (jobId: string) => {
    if (!accountId) {
      toast({
        title: "Wallet Required",
        description: "Please connect your wallet to mark work as delivered",
        variant: "destructive"
      });
      return;
    }

    try {
      const response = await fetch(`/api/marketplace/escrow/${jobId}/deliver`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          freelancerWallet: accountId
        })
      });

      if (!response.ok) {
        throw new Error("Erreur lors du marquage de livraison");
      }

      const result = await response.json();
      
      if (result.success) {
        toast({
          title: result.autoReleased ? "🚀 Fonds libérés automatiquement !" : "✅ Travail marqué comme livré",
          description: result.message,
        });
        
        // Refresh the jobs data
        queryClient.invalidateQueries({ queryKey: ["/api/marketplace/jobs"] });
        
        // Close dialog if auto-released
        if (result.autoReleased) {
          setIsDetailsDialogOpen(false);
        }
      } else {
        throw new Error(result.error);
      }
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive"
      });
    }
  };

  // Handle approve work action
  const handleApproveWork = async (jobId: string) => {
    if (!accountId) {
      toast({
        title: "Wallet Required", 
        description: "Please connect your wallet to approve work",
        variant: "destructive"
      });
      return;
    }

    try {
      const response = await fetch(`/api/marketplace/escrow/${jobId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientWallet: accountId
        })
      });

      if (!response.ok) {
        throw new Error("Erreur lors de l'approbation");
      }

      const result = await response.json();
      
      if (result.success) {
        toast({
          title: result.autoReleased ? "🚀 Fonds libérés automatiquement !" : "✅ Travail approuvé",
          description: result.message,
        });
        
        // Refresh the jobs data
        queryClient.invalidateQueries({ queryKey: ["/api/marketplace/jobs"] });
        
        // Close dialog if auto-released
        if (result.autoReleased) {
          setIsDetailsDialogOpen(false);
        }
      } else {
        throw new Error(result.error);
      }
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive"
      });
    }
  };

  // Handle apply for job action
  const handleApplyForJob = async (job: Job) => {
    if (!accountId) {
      toast({
        title: "Wallet Required",
        description: "Please connect your wallet to apply for jobs",
        variant: "destructive"
      });
      return;
    }

    // Allow applying to own job for testing purposes
    // if (accountId === job.clientWallet) {
    //   toast({
    //     title: "Action non autorisée", 
    //     description: "Vous ne pouvez pas postuler à votre propre mission",
    //     variant: "destructive"
    //   });
    //   return;
    // }

    setSelectedJobForBid(job);
    setIsBidDialogOpen(true);
  };

  // Handle create bid submission
  const handleCreateBid = async (data: CreateBidFormData) => {
    if (!selectedJobForBid || !accountId) return;

    try {
      const response = await fetch("/api/marketplace/bids", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: selectedJobForBid.id,
          freelancerWallet: accountId,
          proposedPrice: data.proposedPrice,
          message: data.message,
          estimatedDuration: data.estimatedDuration
        })
      });

      if (!response.ok) {
        throw new Error("Erreur lors de la candidature");
      }

      const result = await response.json();
      
      if (result.success) {
        toast({
          title: "Candidature envoyée !",
          description: "Votre candidature a été envoyée au client"
        });
        setIsBidDialogOpen(false);
        createBidForm.reset();
        
        // Refresh jobs data
        queryClient.invalidateQueries({ queryKey: ["/api/marketplace/jobs"] });
      } else {
        throw new Error(result.error);
      }
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive"
      });
    }
  };

  // Fetch bids for selected job
  const fetchJobBids = async (jobId: string) => {
    try {
      const response = await fetch(`/api/marketplace/bids/job/${jobId}`);
      const result = await response.json();
      if (result.success) {
        setJobBids(result.bids || []);
      }
    } catch (error) {
      console.error("Error fetching bids:", error);
    }
  };

  // Handle accept bid
  const handleAcceptBid = async (bidId: string, freelancerWallet: string) => {
    if (!selectedJob) return;

    try {
      // Update bid status to accepted
      const bidResponse = await fetch(`/api/marketplace/bids/${bidId}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "accepted" })
      });

      if (!bidResponse.ok) {
        throw new Error("Erreur lors de l'acceptation de la candidature");
      }

      // Update job status and assign freelancer
      const jobResponse = await fetch(`/api/marketplace/jobs/${selectedJob.id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          status: "in_progress",
          selectedBidId: bidId
        })
      });

      if (!jobResponse.ok) {
        throw new Error("Erreur lors de la mise à jour de la mission");
      }

      // Update escrow contract with freelancer
      if (selectedJob.escrowContract) {
        const escrowResponse = await fetch(`/api/marketplace/escrow/${selectedJob.escrowContract.id}/status`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ 
            status: selectedJob.escrowContract.status,
            freelancerWallet: freelancerWallet
          })
        });

        if (!escrowResponse.ok) {
          console.warn("Could not update escrow contract");
        }
      }

      toast({
        title: "Candidature acceptée !",
        description: "Le freelancer a été assigné à la mission"
      });

      // Refresh data
      queryClient.invalidateQueries({ queryKey: ["/api/marketplace/jobs"] });
      fetchJobBids(selectedJob.id);

    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive"
      });
    }
  };

  const handleViewJobDetails = (job: Job) => {
    setSelectedJob(job);
    setIsDetailsDialogOpen(true);
    // Fetch bids when opening job details
    if (job.id) {
      fetchJobBids(job.id);
    }
  };

  if (categoriesLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-muted rounded w-64"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="h-48 bg-muted rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-marketplace-title">
            Marketplace Nia
          </h1>
          <p className="text-muted-foreground mt-2">
            Trouvez des missions ou proposez vos services sur la blockchain Hedera
          </p>
        </div>
      </div>

      {/* Tabs for Client/Freelancer modes */}
      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "client" | "freelancer")} className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="freelancer" className="flex items-center gap-2">
            <User className="w-4 h-4" />
            Freelancer
          </TabsTrigger>
          <TabsTrigger value="client" className="flex items-center gap-2">
            <Briefcase className="w-4 h-4" />
            Client
          </TabsTrigger>
        </TabsList>

        {/* Freelancer Tab - Browse and apply to jobs */}
        <TabsContent value="freelancer" className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Missions disponibles</h2>
          </div>

          {/* Search and filters */}
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input
                  placeholder="Rechercher des missions..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                  data-testid="input-search-jobs"
                />
              </div>
            </div>
            
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-full sm:w-[200px]" data-testid="select-category-filter">
                <SelectValue placeholder="Catégorie" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes les catégories</SelectItem>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Available Jobs List */}
          {jobsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <Card key={i} className="hover-elevate">
                  <CardHeader className="pb-3">
                    <div className="h-6 bg-muted animate-pulse rounded"></div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="h-4 bg-muted animate-pulse rounded"></div>
                    <div className="h-4 bg-muted animate-pulse rounded w-3/4"></div>
                    <div className="h-8 bg-muted animate-pulse rounded"></div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredJobs
                .filter(job => job.status === 'open') // Only show open jobs for freelancers
                .map((job) => {
                  const category = categories.find(c => c.id === job.categoryId);
                  const timeAgo = new Date(job.createdAt).toLocaleDateString('fr-FR');
                  
                  return (
                    <Card key={job.id} className="hover-elevate transition-all" data-testid={`card-job-${job.id}`}>
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-2">
                          <CardTitle className="text-lg line-clamp-2" data-testid={`text-job-title-${job.id}`}>
                            {job.title}
                          </CardTitle>
                          <Badge variant={getStatusBadgeVariant(job.status)} data-testid={`badge-job-status-${job.id}`}>
                            {getStatusLabel(job.status)}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <p className="text-sm text-muted-foreground line-clamp-2" data-testid={`text-job-description-${job.id}`}>
                          {job.description}
                        </p>
                        
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold text-primary" data-testid={`text-job-budget-${job.id}`}>
                            {job.budget} USDC
                          </span>
                          <span className="text-muted-foreground">{timeAgo}</span>
                        </div>
                        
                        {category && (
                          <div className="text-xs text-muted-foreground bg-muted/30 px-2 py-1 rounded">
                            {category.name}
                          </div>
                        )}
                        
                        <Button 
                          variant="outline" 
                          className="w-full"
                          onClick={() => handleViewJobDetails(job)}
                          data-testid={`button-view-job-${job.id}`}
                        >
                          Voir détails
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })
              }
            </div>
          )}

          {filteredJobs.filter(job => job.status === 'open').length === 0 && !jobsLoading && (
            <div className="text-center py-12">
              <p className="text-muted-foreground">Aucune mission disponible pour le moment.</p>
            </div>
          )}

      {/* Create Job Dialog - Only show if wallet is connected */}
      {accountId && (
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogContent className="max-w-2xl" aria-describedby="create-job-description">
            <DialogHeader>
              <DialogTitle>Créer une nouvelle mission</DialogTitle>
            </DialogHeader>
            
            <p id="create-job-description" className="text-sm text-muted-foreground mb-4">
              Remplissez le formulaire ci-dessous pour publier votre mission sur la marketplace.
            </p>
            
            <Form {...createJobForm}>
              <form onSubmit={createJobForm.handleSubmit(handleCreateJob)} className="space-y-6">
                <FormField
                  control={createJobForm.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Titre de la mission</FormLabel>
                      <FormControl>
                        <Input placeholder="Ex: Création d'un site web e-commerce" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={createJobForm.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description détaillée</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Décrivez votre projet, les compétences requises, les livrables attendus..."
                          className="min-h-[120px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={createJobForm.control}
                    name="categoryId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Catégorie</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Sélectionner une catégorie" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {categories.map((category) => (
                              <SelectItem key={category.id} value={category.id}>
                                {category.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={createJobForm.control}
                    name="budget"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Budget (USDC)</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            placeholder="100"
                            min="1"
                            step="0.01"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <FormField
                  control={createJobForm.control}
                  name="deadline"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date limite</FormLabel>
                      <FormControl>
                        <Input 
                          type="datetime-local"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="flex gap-3 justify-end">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setIsCreateDialogOpen(false)}
                  >
                    Annuler
                  </Button>
                  <Button type="submit" data-testid="button-submit-job">
                    Publier la mission
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      )}

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              <div>
                <p className="text-2xl font-bold">2,547</p>
                <p className="text-sm text-muted-foreground">Freelancers actifs</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-primary" />
              <div>
                <p className="text-2xl font-bold">{jobs.filter(j => j.status === 'open').length}</p>
                <p className="text-sm text-muted-foreground">Missions ouvertes</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-primary" />
              <div>
                <p className="text-2xl font-bold">847K</p>
                <p className="text-sm text-muted-foreground">USDC échangés</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              <div>
                <p className="text-2xl font-bold">1,234</p>
                <p className="text-sm text-muted-foreground">Missions terminées</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Categories Grid */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Catégories de services</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {categories.map((category) => (
            <Card key={category.id} className="hover-elevate transition-all cursor-pointer" data-testid={`card-category-${category.id}`}>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <span data-testid={`text-category-name-${category.id}`}>{category.name}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <p className="text-sm text-muted-foreground" data-testid={`text-category-description-${category.id}`}>
                  {category.description}
                </p>
                <div className="mt-4 flex justify-between items-center">
                  <Badge variant="secondary">
                    {jobs.filter(j => j.categoryId === category.id).length} missions
                  </Badge>
                  <Button size="sm" variant="outline">
                    Voir les missions
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
          <Input
            placeholder="Rechercher des missions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-jobs"
          />
        </div>
        
        <Select value={selectedCategory} onValueChange={setSelectedCategory}>
          <SelectTrigger className="md:w-48" data-testid="select-category-filter">
            <SelectValue placeholder="Toutes les catégories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les catégories</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Jobs Grid */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Missions disponibles</h2>
        {jobsLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-6">
                  <div className="space-y-3">
                    <div className="h-4 bg-muted rounded w-3/4"></div>
                    <div className="h-3 bg-muted rounded w-full"></div>
                    <div className="h-3 bg-muted rounded w-2/3"></div>
                    <div className="flex gap-2 mt-4">
                      <div className="h-6 bg-muted rounded w-16"></div>
                      <div className="h-6 bg-muted rounded w-20"></div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredJobs.map((job) => {
              const category = categories.find(c => c.id === job.categoryId);
              const timeAgo = new Date(job.createdAt).toLocaleDateString('fr-FR');
              
              return (
                <Card key={job.id} className="hover-elevate transition-all" data-testid={`card-job-${job.id}`}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-lg line-clamp-2" data-testid={`text-job-title-${job.id}`}>
                        {job.title}
                      </CardTitle>
                      <div className="flex gap-2">
                        <Badge variant={getStatusBadgeVariant(job.status)} data-testid={`badge-job-status-${job.id}`}>
                          {getStatusLabel(job.status)}
                        </Badge>
                        {job.escrowContract && (
                          <Badge variant="secondary" className="bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200">
                            <Shield className="w-3 h-3 mr-1" />
                            Escrow {job.escrowContract.status}
                          </Badge>
                        )}
                      </div>
                    </div>
                    
                    {category && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span data-testid={`text-job-category-${job.id}`}>{category.name}</span>
                        <span>•</span>
                        <span data-testid={`text-job-date-${job.id}`}>{timeAgo}</span>
                      </div>
                    )}
                  </CardHeader>
                  
                  <CardContent className="pt-0">
                    <p className="text-sm text-muted-foreground line-clamp-3 mb-4" data-testid={`text-job-description-${job.id}`}>
                      {job.description}
                    </p>
                    
                    <div className="flex items-center justify-between">
                      <div className="text-lg font-semibold text-primary" data-testid={`text-job-budget-${job.id}`}>
                        {job.budget} USDC
                      </div>
                      <Button size="sm" data-testid={`button-view-job-${job.id}`} onClick={() => handleViewJobDetails(job)}>
                        Voir les détails
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {filteredJobs.length === 0 && !jobsLoading && (
          <div className="text-center py-12">
            <div className="text-muted-foreground">
              <Search className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg">Aucune mission trouvée</p>
              <p className="text-sm">Essayez de modifier vos critères de recherche</p>
            </div>
          </div>
        )}
      </div>

      {/* Escrow Deposit Modal */}
      <Dialog open={escrowModalOpen} onOpenChange={setEscrowModalOpen}>
        <DialogContent className="max-w-lg w-[90vw] max-h-[90vh] overflow-y-auto" aria-describedby="escrow-description">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-orange-500" />
              Dépôt d'escrow requis
            </DialogTitle>
          </DialogHeader>
          
          <div id="escrow-description" className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Pour sécuriser votre mission, vous devez déposer le budget en escrow. 
              Ces fonds seront bloqués jusqu'à la finalisation de la mission.
            </p>
            
            {pendingJob && (
              <div className="bg-muted p-4 rounded-lg space-y-2">
                <div className="flex justify-between items-start gap-2">
                  <span className="font-medium shrink-0">Mission:</span>
                  <span className="text-sm text-right break-words">{pendingJob.job.title}</span>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className="font-medium shrink-0">Montant à déposer:</span>
                  <span className="text-lg font-bold text-green-600 shrink-0">
                    {pendingJob.depositAmount} USDC
                  </span>
                </div>
                <div className="flex justify-between items-center gap-2 text-sm text-muted-foreground">
                  <span className="shrink-0">Wallet client:</span>
                  <span className="font-mono text-right break-all">{pendingJob.job.clientWallet}</span>
                </div>
              </div>
            )}
            
            <div className="bg-yellow-50 dark:bg-yellow-900/20 p-3 rounded-lg border border-yellow-200 dark:border-yellow-800">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-yellow-600 dark:text-yellow-400 mt-0.5" />
                <div className="text-sm text-yellow-800 dark:text-yellow-200">
                  <p className="font-medium">Important:</p>
                  <p>Assurez-vous d'avoir suffisamment de tokens USDC et que votre wallet est connecté.</p>
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex gap-3 pt-4">
            <Button 
              variant="outline" 
              onClick={() => setEscrowModalOpen(false)}
              className="flex-1"
            >
              Annuler
            </Button>
            <Button 
              onClick={handleEscrowDeposit}
              disabled={isDepositing}
              className="flex-1 bg-orange-500 hover:bg-orange-600 disabled:opacity-50"
            >
              {isDepositing ? "Dépôt en cours..." : "Déposer les fonds"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Job Details Dialog */}
      <Dialog open={isDetailsDialogOpen} onOpenChange={setIsDetailsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto" aria-describedby="job-details-description">
          <DialogHeader>
            <DialogTitle>{selectedJob?.title}</DialogTitle>
          </DialogHeader>
          
          <p id="job-details-description" className="text-sm text-muted-foreground mb-4">
            Détails complets de la mission et informations pour postuler.
          </p>

          {selectedJob && (
            <div className="space-y-6">
              {/* Job Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-semibold mb-2">Informations générales</h3>
                  <div className="space-y-2 text-sm">
                    <div>
                      <span className="font-medium">Budget:</span> <span className="text-primary font-semibold">{selectedJob.budget} USDC</span>
                    </div>
                    <div>
                      <span className="font-medium">Statut:</span> <Badge variant={getStatusBadgeVariant(selectedJob.status)}>{getStatusLabel(selectedJob.status)}</Badge>
                    </div>
                    <div>
                      <span className="font-medium">Date limite:</span> {selectedJob.deadline ? new Date(selectedJob.deadline).toLocaleDateString('fr-FR') : 'Non spécifiée'}
                    </div>
                    <div>
                      <span className="font-medium">Publié le:</span> {new Date(selectedJob.createdAt).toLocaleDateString('fr-FR')}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Client:</span> 
                      <span className="font-mono text-sm">{selectedJob.clientWallet}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() => window.open(getExplorerLink('account', selectedJob.clientWallet), '_blank')}
                      >
                        <ExternalLink className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-2">Catégorie</h3>
                  {(() => {
                    const category = categories.find(c => c.id === selectedJob.categoryId);
                    return category ? (
                      <div className="text-sm">
                        <div className="font-medium">{category.name}</div>
                        <div className="text-muted-foreground">{category.description}</div>
                      </div>
                    ) : (
                      <div className="text-sm text-muted-foreground">Catégorie non trouvée</div>
                    );
                  })()}
                </div>
              </div>

              {/* Description */}
              <div>
                <h3 className="font-semibold mb-2">Description du projet</h3>
                <div className="bg-muted/50 p-4 rounded-lg">
                  <p className="text-sm whitespace-pre-wrap">{selectedJob.description}</p>
                </div>
              </div>

              {/* Escrow Information */}
              {selectedJob.escrowContract && (
                <div>
                  <h3 className="font-semibold mb-2 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-orange-500" />
                    Informations Escrow
                  </h3>
                  <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg border border-orange-200 dark:border-orange-800">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="font-medium">Statut:</span>
                        <Badge variant="secondary" className="ml-2 bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200">
                          {selectedJob.escrowContract.status}
                        </Badge>
                      </div>
                      <div>
                        <span className="font-medium">Montant:</span> {selectedJob.escrowContract.amount} USDC
                      </div>
                      {selectedJob.escrowContract.transactionId && (
                        <div className="md:col-span-2">
                          <span className="font-medium">Transaction ID:</span>
                          <div className="flex items-center gap-2 mt-1">
                            <code className="text-xs bg-muted px-2 py-1 rounded font-mono">
                              {selectedJob.escrowContract.transactionId}
                            </code>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0"
                              onClick={() => window.open(getExplorerLink('transaction', selectedJob.escrowContract!.transactionId!), '_blank')}
                            >
                              <ExternalLink className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      )}
                      {selectedJob.escrowContract.fundedAt && (
                        <div>
                          <span className="font-medium">Financé le:</span> {new Date(selectedJob.escrowContract.fundedAt).toLocaleDateString('fr-FR')}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Additional Info */}
              <div>
                <h3 className="font-semibold mb-2">Informations supplémentaires</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium">Type:</span> Mission standard
                  </div>
                  <div>
                    <span className="font-medium">Disponibilité:</span> Immédiate
                  </div>
                </div>
              </div>

              {/* Bids Section - Only show for job owner */}
              {selectedJob.clientWallet === accountId && jobBids.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3">Candidatures ({jobBids.length})</h3>
                  <div className="space-y-3">
                    {jobBids.map((bid: any) => (
                      <div key={bid.id} className="bg-muted/30 p-4 rounded-lg border">
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">Freelancer:</span>
                            <span className="font-mono text-sm">{bid.freelancerWallet}</span>
                            <Badge variant={bid.status === 'accepted' ? 'default' : 'secondary'}>
                              {bid.status}
                            </Badge>
                          </div>
                          <div className="text-right">
                            <div className="font-semibold text-primary">{bid.proposedPrice} USDC</div>
                            <div className="text-sm text-muted-foreground">{bid.estimatedDuration}</div>
                          </div>
                        </div>
                        <p className="text-sm mb-3">{bid.message}</p>
                        {bid.status === 'pending' && selectedJob.status === 'open' && (
                          <Button
                            size="sm"
                            onClick={() => handleAcceptBid(bid.id, bid.freelancerWallet)}
                            data-testid={`button-accept-bid-${bid.id}`}
                          >
                            Accepter cette candidature
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t">
                {/* Early Release Actions - for delivery and approval */}
                {selectedJob.escrowContract && selectedJob.escrowContract.status === 'funded' && (
                  <>
                    {/* Freelancer actions */}
                    {accountId === selectedJob.escrowContract.freelancerWallet && (
                      <>
                        {!selectedJob.escrowContract.freelancerDelivered ? (
                          <Button 
                            className="flex-1"
                            onClick={() => handleDeliverWork(selectedJob.id)}
                            data-testid="button-deliver-work"
                          >
                            📦 Marquer comme livré
                          </Button>
                        ) : (
                          <Button 
                            variant="outline"
                            className="flex-1"
                            disabled
                            data-testid="text-work-delivered"
                          >
                            ✅ Travail livré
                          </Button>
                        )}
                      </>
                    )}
                    
                    {/* Client actions */}
                    {accountId === selectedJob.clientWallet && (
                      <>
                        {selectedJob.escrowContract.freelancerDelivered && !selectedJob.escrowContract.clientApproved ? (
                          <Button 
                            className="flex-1 bg-green-600 hover:bg-green-700"
                            onClick={() => handleApproveWork(selectedJob.id)}
                            data-testid="button-approve-work"
                          >
                            ✅ Approuver le travail
                          </Button>
                        ) : selectedJob.escrowContract.clientApproved ? (
                          <Button 
                            variant="outline"
                            className="flex-1"
                            disabled
                            data-testid="text-work-approved"
                          >
                            ✅ Travail approuvé
                          </Button>
                        ) : (
                          <Button 
                            variant="outline"
                            className="flex-1"
                            disabled
                            data-testid="text-awaiting-delivery"
                          >
                            ⏳ En attente de livraison
                          </Button>
                        )}
                      </>
                    )}
                  </>
                )}
                
                {/* Default actions for non-escrow or other users */}
                {(!selectedJob.escrowContract || 
                  selectedJob.escrowContract.status !== 'funded' || 
                  (accountId !== selectedJob.clientWallet && 
                   accountId !== selectedJob.escrowContract.freelancerWallet)) && (
                  <>
                    <Button 
                      className="flex-1" 
                      data-testid="button-apply-job"
                      onClick={() => handleApplyForJob(selectedJob)}
                    >
                      Postuler à cette mission
                    </Button>
                    <Button variant="outline" data-testid="button-contact-client">
                      Contacter le client
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Bid Creation Dialog */}
      <Dialog open={isBidDialogOpen} onOpenChange={setIsBidDialogOpen}>
        <DialogContent className="max-w-2xl" aria-describedby="bid-creation-description">
          <DialogHeader>
            <DialogTitle>Postuler à la mission</DialogTitle>
          </DialogHeader>
          
          <p id="bid-creation-description" className="text-sm text-muted-foreground mb-4">
            Présentez votre candidature pour cette mission.
          </p>

          {selectedJobForBid && (
            <div className="mb-6 p-4 bg-muted/50 rounded-lg">
              <h4 className="font-medium mb-2">{selectedJobForBid.title}</h4>
              <div className="text-sm text-muted-foreground">
                <span>Budget initial: </span>
                <span className="font-semibold text-primary">{selectedJobForBid.budget} USDC</span>
              </div>
            </div>
          )}
          
          <Form {...createBidForm}>
            <form onSubmit={createBidForm.handleSubmit(handleCreateBid)} className="space-y-6">
              <FormField
                control={createBidForm.control}
                name="proposedPrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Prix proposé (USDC)</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        placeholder="Votre prix en USDC"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={createBidForm.control}
                name="estimatedDuration"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Durée estimée</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Ex: 2 semaines, 5 jours..."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={createBidForm.control}
                name="message"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Message de candidature</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Présentez-vous et expliquez pourquoi vous êtes le bon choix pour cette mission..."
                        className="min-h-[120px]"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-3 pt-4">
                <Button type="submit" className="flex-1" data-testid="button-submit-bid">
                  Envoyer ma candidature
                </Button>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setIsBidDialogOpen(false)}
                  data-testid="button-cancel-bid"
                >
                  Annuler
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

        </TabsContent>
        
        {/* Client Tab - Create and manage jobs */}
        <TabsContent value="client" className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Mes missions</h2>
            {accountId ? (
              <Button
                onClick={() => setIsCreateDialogOpen(true)}
                className="gap-2"
                data-testid="button-create-job"
              >
                <Plus className="w-4 h-4" />
                Créer une mission
              </Button>
            ) : (
              <Button
                onClick={() => {
                  toast({
                    title: "Connexion requise",
                    description: "Veuillez connecter votre wallet depuis la navbar pour créer des missions",
                    variant: "destructive"
                  });
                }}
                className="gap-2"
                data-testid="button-create-job-disabled"
              >
                <Plus className="w-4 h-4" />
                Créer une mission
              </Button>
            )}
          </div>

          {/* Client view content - My created jobs */}
          <div>
            <h3 className="text-lg font-medium mb-4">Missions que j'ai créées</h3>
            {accountId ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {jobs
                  .filter(job => job.clientWallet === accountId)
                  .map((job) => {
                    const category = categories.find(c => c.id === job.categoryId);
                    const timeAgo = new Date(job.createdAt).toLocaleDateString('fr-FR');
                    
                    return (
                      <Card key={job.id} className="hover-elevate transition-all" data-testid={`card-my-job-${job.id}`}>
                        <CardHeader className="pb-3">
                          <div className="flex items-start justify-between gap-2">
                            <CardTitle className="text-lg line-clamp-2">{job.title}</CardTitle>
                            <Badge variant={getStatusBadgeVariant(job.status)}>
                              {getStatusLabel(job.status)}
                            </Badge>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <p className="text-sm text-muted-foreground line-clamp-2">{job.description}</p>
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-semibold text-primary">{job.budget} USDC</span>
                            <span className="text-muted-foreground">{timeAgo}</span>
                          </div>
                          <Button 
                            variant="outline" 
                            className="w-full"
                            onClick={() => handleViewJobDetails(job)}
                            data-testid={`button-view-my-job-${job.id}`}
                          >
                            Voir détails & candidatures
                          </Button>
                        </CardContent>
                      </Card>
                    );
                  })
                }
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-muted-foreground">Connectez votre wallet pour voir vos missions</p>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Create Job Dialog - Only show if wallet is connected */}
      {accountId && (
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogContent className="max-w-2xl" aria-describedby="create-job-description">
            <DialogHeader>
              <DialogTitle>Créer une nouvelle mission</DialogTitle>
            </DialogHeader>
            
            <p id="create-job-description" className="text-sm text-muted-foreground mb-4">
              Remplissez le formulaire ci-dessous pour publier votre mission sur la marketplace.
            </p>
            
            <Form {...createJobForm}>
              <form onSubmit={createJobForm.handleSubmit(handleCreateJob)} className="space-y-6">
                <FormField
                  control={createJobForm.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Titre de la mission</FormLabel>
                      <FormControl>
                        <Input placeholder="Ex: Création d'un site web e-commerce" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={createJobForm.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description détaillée</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Décrivez votre projet, les compétences requises, les livrables attendus..."
                          className="min-h-[120px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={createJobForm.control}
                    name="categoryId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Catégorie</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Sélectionner une catégorie" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {categories.map((category) => (
                              <SelectItem key={category.id} value={category.id}>
                                {category.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={createJobForm.control}
                    name="budget"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Budget (USDC)</FormLabel>
                        <FormControl>
                          <Input type="number" placeholder="1000" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <FormField
                  control={createJobForm.control}
                  name="deadline"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date limite</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex gap-3 pt-4">
                  <Button type="submit" className="flex-1" data-testid="button-submit-job">
                    Publier la mission
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setIsCreateDialogOpen(false)}
                    data-testid="button-cancel-job"
                  >
                    Annuler
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      )}

    </div>
  );
}