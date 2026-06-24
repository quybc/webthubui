import { useQuery } from "@tanstack/react-query";
import { getProfile } from "../api/user.api";
import { UserProfile } from "../types/user.types";

export const useProfile = () => {
  return useQuery<UserProfile>({
    queryKey: ["profile"],
    queryFn: getProfile,
    staleTime: 5 * 60 * 1000,
  });
};
