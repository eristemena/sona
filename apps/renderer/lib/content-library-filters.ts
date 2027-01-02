import type {
  LibraryFilter,
  LibraryLesson,
  SaveContentSuccess,
} from "@sona/domain/contracts/content-library";

export const CONTENT_LIBRARY_FILTER_OPTIONS: Array<{ id: LibraryFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "article", label: "Articles" },
  { id: "srt", label: "Subtitles" },
  { id: "generated", label: "Generated" },
  { id: "song", label: "Songs" },
];

export type LibrarySortOption =
  | "last-read"
  | "newest"
  | "oldest"
  | "title-asc"
  | "title-desc";

export const CONTENT_LIBRARY_SORT_OPTIONS: Array<{
  id: LibrarySortOption;
  label: string;
}> = [
  { id: "last-read", label: "Last read" },
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "title-asc", label: "Name A to Z" },
  { id: "title-desc", label: "Name Z to A" },
];

export type ContentBlockSummary = SaveContentSuccess["blocks"][number];

const SOURCE_TYPE_LABELS: Record<LibraryLesson["sourceType"], string> = {
  article: "Article",
  generated: "Generated",
  srt: "Subtitle",
};

/** The word in its row. A song is only a song there, and its kind comes back with "Take out of Songs". */
export function getKindLabel(lesson: Pick<LibraryLesson, "isSong" | "sourceType">): string {
  return lesson.isSong ? "Song" : SOURCE_TYPE_LABELS[lesson.sourceType];
}

/** A song is only under "All" and "Songs". */
export function fitsFilter(lesson: Pick<LibraryLesson, "isSong" | "sourceType">, filter: LibraryFilter): boolean {
  return filter === "all" || (lesson.isSong ? filter === "song" : filter === lesson.sourceType);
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
  item: Pick<LibraryLesson, "sourceType" | "provenanceLabel" | "provenanceDetail">,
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
  song: "No songs yet.",
};

/** `isElsewhere`: another tab has something. */
export function getNothingFoundText(filter: LibraryFilter, search: string, isElsewhere = false): string {
  const searched = search.trim();
  if (isElsewhere) {
    const tab = CONTENT_LIBRARY_FILTER_OPTIONS.find(({ id }) => id === filter)!.label;
    return `Nothing found in ${tab} for “${searched}”.`;
  }
  if (searched || filter === "all") {
    return `No lessons and no lines found for “${searched}”.`;
  }

  return EMPTY_FILTER_TEXT[filter];
}

/** "13 lessons", or "4 of 13 lessons". */
export const getLessonCountText = (count: number, total: number): string =>
  `${count === total ? "" : `${count} of `}${total} lesson${total === 1 ? "" : "s"}`;

/** "17 lines". */
export const getLineCountLabel = (count: number): string => `${count} line${count === 1 ? "" : "s"}`;

/** A song has lines, and all other lessons have sentences. */
export function getPartName({ isSong }: { isSong: boolean }, count = 1): string {
  return `${isSong ? "line" : "sentence"}${count === 1 ? "" : "s"}`;
}

/** "30 sentences", or "38 lines" for a song. */
export function getPartCountLabel(lesson: { isSong: boolean }, count: number): string {
  return `${count} ${getPartName(lesson, count)}`;
}

/** "5 spaces", between the paragraphs. */
export const getSpaceCountLabel = (count: number): string => `${count} space${count === 1 ? "" : "s"}`;

/** "added 3 August", only for lessons that have the same name as another one. */
export function getAddedTexts(lessons: LibraryLesson[]): Map<string, string> {
  const texts = new Map<string, string>();
  for (const sameName of groupBy(lessons, ({ title }) => title.trim().toLocaleLowerCase())) {
    if (sameName.length === 1) {
      continue;
    }

    for (const sameDay of groupBy(sameName, ({ createdAt }) => getDateText(createdAt))) {
      for (const { createdAt, id } of sameDay) {
        const time = new Date(createdAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
        const date = getDateText(createdAt);
        texts.set(id, `added ${sameDay.length === 1 ? date : `${date}, ${time}`}`);
      }
    }
  }
  return texts;
}

function groupBy<Item>(items: Item[], getKey: (item: Item) => string): Item[][] {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const key = getKey(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.values()];
}

function getDateText(time: number): string {
  const date = new Date(time);
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }),
  });
}

export function applyContentLibraryQuery(input: {
  items: LibraryLesson[];
  filter: LibraryFilter;
  /** The ids of the lessons that the search found. Without a search, all lessons fit. */
  found?: { has(id: string): boolean } | null;
  sort: LibrarySortOption;
  /** It stays at its place, also when it does not fit the filter any more. */
  keptId?: string | null;
}) {
  const filteredItems = input.items.filter((item) => {
    const matchesFilter =
      item.id === input.keptId || fitsFilter(item, input.filter);

    return matchesFilter && (input.found?.has(item.id) ?? true);
  });

  return [...filteredItems].sort((left, right) => {
    switch (input.sort) {
      case "last-read":
        // The lessons that were never opened come last, newest first.
        return (
          (right.place?.lastReadAt ?? 0) - (left.place?.lastReadAt ?? 0) ||
          right.createdAt - left.createdAt
        );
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