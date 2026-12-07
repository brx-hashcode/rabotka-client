import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  getProfileLinkedin,
  removeProfileLinkedin,
  setProfileLinkedin,
  type ProfileLinkedin,
} from "@/lib/api/profile-linkedin-controller";
import { linkedinContent } from "@/content/profile/linkedin";

export const PROFILE_LINKEDIN_KEY = ["profile-linkedin"] as const;

export function useProfileLinkedin(enabled = true) {
  return useQuery({
    queryKey: PROFILE_LINKEDIN_KEY,
    queryFn: getProfileLinkedin,
    enabled,
    staleTime: 60_000,
  });
}

function useLinkedinMutation<A>(
  fn: (arg: A) => Promise<ProfileLinkedin>,
  success: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      qc.setQueryData(PROFILE_LINKEDIN_KEY, data);
      toast.success(success);
    },
    onError: (err: Error) =>
      toast.error(err.message || "Une erreur est survenue, réessayez."),
  });
}

export const useSetProfileLinkedin = () =>
  useLinkedinMutation(
    (url: string) => setProfileLinkedin(url),
    linkedinContent.saved,
  );

export const useRemoveProfileLinkedin = () =>
  useLinkedinMutation<void>(
    () => removeProfileLinkedin(),
    linkedinContent.removed,
  );
