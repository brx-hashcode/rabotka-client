import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { updateAvatar } from "@/lib/api/profile-controller";
import {
  getIllustratedAvatarOptions,
  setIllustratedAvatar,
  type IllustratedAvatar,
} from "@/lib/api/avatar-controller";

export function useUpdateAvatar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["profile", "avatar"],
    mutationFn: (file: File) => updateAvatar(file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile", "me"] });
    },
  });
}

/** The illustrated-avatar builder's choices (they change with a deploy only). */
export function useIllustratedAvatarOptions(enabled: boolean) {
  return useQuery({
    queryKey: ["avatars", "illustrated", "options"],
    queryFn: getIllustratedAvatarOptions,
    enabled,
    staleTime: Infinity,
  });
}

/** Makes an illustrated avatar the profile photo. */
export function useSetIllustratedAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["profile", "avatar", "illustrated"],
    mutationFn: (avatar: IllustratedAvatar) => setIllustratedAvatar(avatar),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile", "me"] });
    },
  });
}
