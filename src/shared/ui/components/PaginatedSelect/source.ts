import type { PaginationMeta } from "@/shared/types/client";

export interface SelectOption {
  value: string;
  label: string;
}

export interface PaginatedSelectSource {
  options: SelectOption[] | undefined;
  meta: PaginationMeta | undefined;
  search: string;
  term: string;
  perPage: number;
  onSearchChange: (search: string) => void;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  onRetry: () => void;
}

export interface PaginatedSelectMessages {
  searchLabel: string;
  itemLabel: string;
  loading: string;
  error: string;
  empty: string;
  noResults: string;
}

export function sourceStatus(source: PaginatedSelectSource, messages: PaginatedSelectMessages): string {
  if (source.isLoading) return messages.loading;
  if (source.isError) return messages.error;
  if (source.meta?.total !== 0) return "";
  return source.term ? messages.noResults : messages.empty;
}

export function labelFor(
  value: string | undefined,
  options: SelectOption[] | undefined,
  picked: SelectOption | null,
  selectedLabel: string | undefined,
): string | undefined {
  if (!value) return undefined;
  const listed = options?.find((option) => option.value === value)?.label;
  if (listed) return listed;
  return picked?.value === value ? picked.label : selectedLabel;
}
