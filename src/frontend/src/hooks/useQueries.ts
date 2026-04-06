import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Signal, Summary } from "../backend.d";
import { useActor } from "./useActor";

export function useGetAllSignals() {
  const { actor, isFetching } = useActor();
  return useQuery<Signal[]>({
    queryKey: ["signals"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getAllSignals();
    },
    enabled: !!actor && !isFetching,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function useGetTodaySummary() {
  const { actor, isFetching } = useActor();
  return useQuery<Summary>({
    queryKey: ["summary"],
    queryFn: async () => {
      if (!actor) {
        return {
          paperProfit: 0,
          totalSignals: BigInt(0),
          activeSignals: BigInt(0),
        };
      }
      return actor.getTodaySummary();
    },
    enabled: !!actor && !isFetching,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function useToggleSignal() {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: bigint) => {
      if (!actor) throw new Error("No actor available");
      return actor.toggleSignalStatus(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["signals"] });
      queryClient.invalidateQueries({ queryKey: ["summary"] });
    },
  });
}
