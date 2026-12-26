import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";

/** The music styles people can pick. The list comes from the server so there is one source of truth. */
export const useTagOptions = () => useQuery({ queryKey: ["tag-options"], queryFn: api.tags.options, staleTime: Infinity });

export const useBlocoTags = (blocoId: number, enabled = true) =>
  useQuery({ queryKey: ["tags", blocoId], queryFn: () => api.tags.list(blocoId), enabled });

/** Adding or removing a tag refreshes that bloco's tags and the Desfiles list (which carries them for filtering). */
export function useTagActions(blocoId: number) {
  const client = useQueryClient();
  const refresh = () =>
    Promise.all([client.invalidateQueries({ queryKey: ["tags", blocoId] }), client.invalidateQueries({ queryKey: ["desfiles"] })]);
  return {
    add: useMutation({ mutationFn: (v: { kind: "style" | "lgbt"; value: string }) => api.tags.add(blocoId, v.kind, v.value), onSettled: refresh }),
    remove: useMutation({ mutationFn: (tagId: number) => api.tags.remove(blocoId, tagId), onSettled: refresh }),
  };
}
