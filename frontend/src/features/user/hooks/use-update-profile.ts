import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateProfile } from "../api/user.api";
import { UserProfile } from "../types/user.types";

export const useUpdateProfile = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateProfile,
    onSuccess: (updatedProfile) => {
      queryClient.setQueryData<UserProfile>(["profile"], updatedProfile);
    },
  });
};
