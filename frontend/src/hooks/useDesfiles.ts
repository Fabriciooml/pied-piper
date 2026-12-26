import { useQuery } from "@tanstack/react-query";
import { api } from "../api";

export const useDesfiles = () => useQuery({ queryKey: ["desfiles"], queryFn: api.desfiles });
export const useEdition = () => useQuery({ queryKey: ["edition"], queryFn: api.edition });
