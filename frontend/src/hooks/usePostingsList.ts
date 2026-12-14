import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { listPostings, type PostingFilters } from "../api/postings";

export function usePostingsList(filters: PostingFilters, enabled = true) {
  return useInfiniteQuery({
    queryKey: ["postings", "list", filters],
    queryFn: ({ pageParam }) => listPostings(filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((count, page) => count + page.items.length, 0);
      return loaded < lastPage.total ? loaded : undefined;
    },
    placeholderData: keepPreviousData,
    enabled,
  });
}