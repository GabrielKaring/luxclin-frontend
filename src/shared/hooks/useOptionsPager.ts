"use client";

import { useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { OptionsPage, OptionsPageParams } from "@/shared/api/lookups";
import type { PaginatedSelectSource, SelectOption } from "@/shared/ui";
import { useSearchFilter } from "./useSearchFilter";

export interface OptionsPager {
  search: string;
  setSearch: (search: string) => void;
  params: OptionsPageParams;
  setPage: (page: number) => void;
  setPerPage: (perPage: number) => void;
}

export function useOptionsPager(initialPerPage = 10): OptionsPager {
  const { search, setSearch, debouncedSearch, page, setPage } = useSearchFilter();
  const [perPage, setPerPageState] = useState(initialPerPage);

  function setPerPage(next: number) {
    setPerPageState(next);
    setPage(1);
  }

  return {
    search,
    setSearch,
    params: { search: debouncedSearch.trim(), page, perPage },
    setPage,
    setPerPage,
  };
}

export function pagedSelectSource<T>(
  pager: OptionsPager,
  query: UseQueryResult<OptionsPage<T>>,
  toOption: (item: T) => SelectOption,
): PaginatedSelectSource {
  return {
    options: query.data?.data.map(toOption),
    meta: query.data?.meta,
    search: pager.search,
    term: pager.params.search,
    perPage: pager.params.perPage,
    onSearchChange: pager.setSearch,
    onPageChange: pager.setPage,
    onPerPageChange: pager.setPerPage,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    onRetry: () => {
      query.refetch();
    },
  };
}
