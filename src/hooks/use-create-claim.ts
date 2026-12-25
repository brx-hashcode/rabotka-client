import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createClaim, type CreateClaimPayload } from "@/lib/api/claims-controller";
import { useToast } from "@/hooks/use-toast";

export const useCreateClaim = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (data: CreateClaimPayload) => createClaim(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["profile", "claims"],
        refetchType: "all",
      });
      toast({
        title: "Réclamation envoyée",
      });
    },
    onError: (error) => {
      toast({
        title: "La réclamation n'a pas pu être envoyée",
        variant: "destructive",
      });
    },
  });
};
