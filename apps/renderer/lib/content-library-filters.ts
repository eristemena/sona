import type {
  LibraryFilter,
  SaveContentSuccess,
} from "@sona/domain/contracts/content-library";

export const CONTENT_LIBRARY_FILTER_OPTIONS: Array<{ id: LibraryFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "article", label: "Articles" },
  { id: "srt", label: "Subtitles" },
  { id: "generated", label: "Generated" },
];

export type LibrarySortOption =
  | "newest"
  | "oldest"
  | "title-asc"
  | "title-desc";

export const CONTENT_LIBRARY_SORT_OPTIONS: Array<{
  id: LibrarySortOption;
  label: string;
}> = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "title-asc", label: "Name A to Z" },
  { id: "title-desc", label: "Name Z to A" },
];

export type LibraryItemSummary = SaveContentSuccess["item"];
export type ContentBlockSummary = SaveContentSuccess["blocks"][number];

const SOURCE_TYPE_LABELS: Record<LibraryItemSummary["sourceType"], string> = {
  article: "Article",
  generated: "Generated",
  srt: "Subtitle",
};

export function getSourceTypeLabel(
  sourceType: LibraryItemSummary["sourceType"],
): string {
  return SOURCE_TYPE_LABELS[sourceType];
}

const SOURCE_LABELS: Record<string, string> = {
  "Subtitle import": "Subtitle file",
  "Article paste": "Pasted text",
  "Article scrape": "From a web page",
  "Generation request": "Made by Sona",
};

/** The database has the older name of the way a lesson was added. */
export function getSourceLabel(provenanceLabel: string): string {
  return SOURCE_LABELS[provenanceLabel] ?? provenanceLabel;
}

/** Where a lesson comes from. A web page has its address. */
export function getLessonSource(
  item: Pick<LibraryItemSummary, "sourceType" | "provenanceLabel" | "provenanceDetail">,
): { text: string; url: string | null } {
  const label = getSourceLabel(item.provenanceLabel);
  const detail = item.provenanceDetail;

  switch (item.sourceType) {
    case "article":
      return { text: label, url: /^https?:\/\//.test(detail) ? detail : null };
    case "srt":
      return { text: `${label}: ${detail}`, url: null };
    case "generated":
      return { text: `${label}. ${detail.split(" · ")[0]}`, url: null };
  }
}

const EMPTY_FILTER_TEXT: Record<Exclude<LibraryFilter, "all">, string> = {
  article: "No articles yet.",
  srt: "No subtitles yet.",
  generated: "No generated lessons yet.",
};

export function getNothingFoundText(filter: LibraryFilter, search: string): string {
  const searched = search.trim();
  if (searched || filter === "all") {
    return `No lessons found for "${searched}".`;
  }

  return EMPTY_FILTER_TEXT[filter];
}

export function getSentenceCountLabel(blockCount: number): string {
  return `${blockCount} ${blockCount === 1 ? "sentence" : "sentences"}`;
}

export function getEstimatedReadTimeLabel(blockCount: number): string {
  const minutes = Math.max(1, Math.round(blockCount / 36));
  return `about ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}

export function applyContentLibraryQuery(input: {
  items: LibraryItemSummary[];
  filter: LibraryFilter;
  search: string;
  sort: LibrarySortOption;
}) {
  const normalizedSearch = input.search.trim().toLocaleLowerCase();

  const filteredItems = input.items.filter((item) => {
    const matchesFilter =
      input.filter === "all" || item.sourceType === input.filter;
    const haystack =
      `${item.title} ${item.provenanceLabel} ${item.provenanceDetail}`.toLocaleLowerCase();
    const matchesSearch =
      normalizedSearch.length === 0 || haystack.includes(normalizedSearch);

    return matchesFilter && matchesSearch;
  });

  return [...filteredItems].sort((left, right) => {
    switch (input.sort) {
      case "newest":
        return right.createdAt - left.createdAt;
      case "oldest":
        return left.createdAt - right.createdAt;
      case "title-asc":
        return left.title.localeCompare(right.title);
      case "title-desc":
        return right.title.localeCompare(left.title);
    }
  });
}