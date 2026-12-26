import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";

/** The Roteiros of the current edition. Needs a login. */
export const useRoteiros = (enabled = true) =>
  useQuery({ queryKey: ["roteiros"], queryFn: api.roteiros.list, enabled });

/**
 * One Roteiro. It refreshes when the tab regains focus and every 30 seconds while open,
 * so friends see each other's changes (last write wins, no live sync).
 */
export const useRoteiro = (id: string) =>
  useQuery({
    queryKey: ["roteiro", id],
    queryFn: () => api.roteiros.get(id),
    staleTime: 0,
    refetchInterval: 30_000,
    retry: false,
  });

/** Every change to a Roteiro, each followed by a refresh of what is on screen. */
export function useRoteiroActions(id: string) {
  const client = useQueryClient();
  const refresh = () =>
    Promise.all([client.invalidateQueries({ queryKey: ["roteiro", id] }), client.invalidateQueries({ queryKey: ["roteiros"] })]);
  const action = <A,>(run: (arg: A) => Promise<unknown>) =>
    useMutation({ mutationFn: run, onSettled: refresh });

  return {
    rename: action((title: string) => api.roteiros.rename(id, title)),
    note: action((v: { entryId: number; note: string }) => api.roteiros.changeEntry(id, v.entryId, { note: v.note })),
    stay: action((v: { entryId: number; minutes: number }) => api.roteiros.changeEntry(id, v.entryId, { stay_minutes: v.minutes })),
    done: action((v: { entryId: number; done: boolean }) => api.roteiros.changeEntry(id, v.entryId, { done: v.done })),
    remove: action((entryId: number) => api.roteiros.removeEntry(id, entryId)),
    reorder: action((entryIds: number[]) => api.roteiros.reorder(id, entryIds)),
  };
}

export function useCreateRoteiro() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.roteiros.create,
    onSuccess: () => client.invalidateQueries({ queryKey: ["roteiros"] }),
  });
}

export function useAddEntry() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (v: { roteiroId: string; pbhId: number }) => api.roteiros.addEntry(v.roteiroId, v.pbhId),
    onSuccess: (_roteiro, v) =>
      Promise.all([
        client.invalidateQueries({ queryKey: ["roteiro", v.roteiroId] }),
        client.invalidateQueries({ queryKey: ["roteiros"] }),
      ]),
  });
}
