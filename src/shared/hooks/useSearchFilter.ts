"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

const DEBOUNCE_MS = 400;

export interface SearchFilter {
  search: string;
  setSearch: Dispatch<SetStateAction<string>>;
  debouncedSearch: string;
  page: number;
  setPage: Dispatch<SetStateAction<number>>;
  clearSearch: () => void;
}

export function useSearchFilter(): SearchFilter {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (search === debouncedSearch) return;

    timer.current = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer.current);
  }, [search, debouncedSearch]);

  function clearSearch() {
    clearTimeout(timer.current);
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  return { search, setSearch, debouncedSearch, page, setPage, clearSearch };
}
