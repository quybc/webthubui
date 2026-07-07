import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getWishlist, getWishlistItemIds, toggleWishlist } from "../api/wishlist.api";
import { getAuthToken } from "@/lib/auth";

export const useWishlist = () => {
  const hasToken = typeof window !== "undefined" && !!getAuthToken();
  return useQuery({
    queryKey: ["wishlist"],
    queryFn: getWishlist,
    enabled: hasToken,
    staleTime: 2 * 60 * 1000,
  });
};

export const useWishlistIds = () => {
  const hasToken = typeof window !== "undefined" && !!getAuthToken();
  return useQuery({
    queryKey: ["wishlist-ids"],
    queryFn: getWishlistItemIds,
    enabled: hasToken,
    staleTime: 5 * 60 * 1000,
  });
};

export const useToggleWishlist = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: toggleWishlist,
    onSuccess: () => {
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      queryClient.invalidateQueries({ queryKey: ["wishlist-ids"] });
    },
  });
};
