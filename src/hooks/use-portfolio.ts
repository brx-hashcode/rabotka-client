import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  listPortfolio,
  createPortfolioItem,
  updatePortfolioItem,
  removePortfolioItem,
  addPortfolioImages,
  removePortfolioImage,
  type PortfolioItem,
  type UpdatePortfolioItemPayload,
} from "@/lib/api/portfolio-controller";

const PORTFOLIO_KEY = ["profile", "portfolio"];

export function usePortfolio(enabled = true) {
  return useQuery<PortfolioItem[]>({
    queryKey: PORTFOLIO_KEY,
    queryFn: listPortfolio,
    enabled,
    retry: false,
  });
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function useCreatePortfolioItem() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (data: { description: string; images: File[] }) =>
      createPortfolioItem(data.description, data.images),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: PORTFOLIO_KEY,
        refetchType: "all",
      });
      toast({ description: "Publication ajoutée." });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        description: errorMessage(error, "La publication n'a pas pu être ajoutée. Réessayez."),
      });
    },
  });
}

export function useUpdatePortfolioItem() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (data: { id: string; payload: UpdatePortfolioItemPayload }) =>
      updatePortfolioItem(data.id, data.payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: PORTFOLIO_KEY,
        refetchType: "all",
      });
      toast({ description: "Publication mise à jour." });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        description: errorMessage(error, "La publication n'a pas pu être modifiée. Réessayez."),
      });
    },
  });
}

export function useDeletePortfolioItem() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (id: string) => removePortfolioItem(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: PORTFOLIO_KEY,
        refetchType: "all",
      });
      toast({ description: "Publication supprimée." });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        description: errorMessage(error, "La publication n'a pas pu être supprimée. Réessayez."),
      });
    },
  });
}

export function useAddPortfolioImages() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (data: { id: string; images: File[] }) =>
      addPortfolioImages(data.id, data.images),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: PORTFOLIO_KEY,
        refetchType: "all",
      });
      toast({ description: "Images ajoutées." });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        description: errorMessage(error, "Les images n'ont pas pu être ajoutées. Réessayez."),
      });
    },
  });
}

export function useRemovePortfolioImage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (data: { id: string; imageId: string }) =>
      removePortfolioImage(data.id, data.imageId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: PORTFOLIO_KEY,
        refetchType: "all",
      });
      toast({ description: "Image supprimée." });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        description: errorMessage(error, "L'image n'a pas pu être supprimée. Réessayez."),
      });
    },
  });
}
