'use client'

import { startTransition, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'

import type {
  CreateArticleFromPasteInput,
  CreateArticleFromUrlInput,
  GeneratePracticeSentencesInput,
  ImportSrtInput,
  LibraryFilter,
  SaveContentResult,
  UpdateContentInput,
  UpdateContentResult,
} from "@sona/domain/contracts/content-library";
import type { WindowSona } from '@sona/domain/contracts/window-sona'

import { explainError, NOT_READY_MESSAGE } from './web-api'

import {
  applyContentLibraryQuery,
  type ContentBlockSummary,
  type LibraryItemSummary,
  type LibrarySortOption,
} from "./content-library-filters";

let lastSelectedLibraryItemId: string | null = null

function getContentApi(): WindowSona['content'] | null {
  if (typeof window === 'undefined' || typeof window.sona === 'undefined') {
    return null
  }

  return window.sona.content
}

export function useContentLibrary() {
  const [filter, setFilter] = useState<LibraryFilter>('all')
  const [sort, setSort] = useState<LibrarySortOption>("newest");
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [catalogItems, setCatalogItems] = useState<LibraryItemSummary[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(lastSelectedLibraryItemId)
  const [selectedBlocks, setSelectedBlocks] = useState<ContentBlockSummary[]>([])
  const [isLoadingItems, setIsLoadingItems] = useState(true)
  const [isLoadingBlocks, setIsLoadingBlocks] = useState(false)
  /** The lessons could not be loaded. */
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  /** The sentences of the chosen lesson could not be loaded. */
  const [blocksErrorMessage, setBlocksErrorMessage] = useState<string | null>(null)
  const latestRequest = useRef(0)

  const refreshItems = useCallback(async (preferredItemId?: string) => {
    const contentApi = getContentApi()
    if (!contentApi) {
      throw new Error(NOT_READY_MESSAGE)
    }

    const request = ++latestRequest.current
    const nextItems = await contentApi.listLibraryItems()
    if (request !== latestRequest.current) {
      return
    }

    setErrorMessage(null)
    setCatalogItems(nextItems)
    startTransition(() => {
      setSelectedItemId((current) => {
        const candidateId = preferredItemId ?? current
        if (candidateId && nextItems.some((item) => item.id === candidateId)) {
          return candidateId
        }

        return null
      })
    })
  }, [])

  const reload = useCallback(async () => {
    setIsLoadingItems(true)
    try {
      await refreshItems()
    } catch (error) {
      setErrorMessage(
        getContentApi() ? explainError(error, 'The lessons could not be loaded.') : NOT_READY_MESSAGE,
      )
    } finally {
      setIsLoadingItems(false)
    }
  }, [refreshItems])

  useEffect(() => {
    void reload()

    return () => {
      latestRequest.current += 1
    }
  }, [reload])

  const items = useMemo(
    () =>
      applyContentLibraryQuery({
        items: catalogItems,
        filter,
        search: deferredSearch,
        sort,
      }),
    [catalogItems, deferredSearch, filter, sort],
  );

  useEffect(() => {
    if (!selectedItemId) {
      return;
    }

    if (!items.some((item) => item.id === selectedItemId)) {
      setSelectedItemId(null);
      setSelectedBlocks([]);
    }
  }, [items, selectedItemId]);

  useEffect(() => {
    let active = true
    const contentApi = getContentApi()

    setBlocksErrorMessage(null)
    if (!contentApi || !selectedItemId) {
      setSelectedBlocks([])
      setIsLoadingBlocks(false)
      return
    }

    setIsLoadingBlocks(true)

    void contentApi
      .getContentBlocks(selectedItemId)
      .then((blocks) => {
        if (active) {
          setSelectedBlocks(blocks)
        }
      })
      .catch((error) => {
        if (active) {
          setSelectedBlocks([])
          setBlocksErrorMessage(explainError(error, 'The sentences could not be loaded.'))
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingBlocks(false)
        }
      })

    return () => {
      active = false
    }
  }, [selectedItemId])

  useEffect(() => {
    lastSelectedLibraryItemId = selectedItemId
  }, [selectedItemId])

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedItemId) ?? null,
    [items, selectedItemId],
  )

  /** Returns the reason when the lesson stays. */
  async function deleteContent(contentItemId: string): Promise<string | null> {
    const contentApi = getContentApi()
    if (!contentApi) {
      return NOT_READY_MESSAGE
    }

    try {
      await contentApi.deleteContent(contentItemId)
    } catch (error) {
      // It can be gone already.
      await refreshItems().catch(() => undefined)
      return explainError(error, 'The lesson was not deleted.')
    }

    await reload()
    return null
  }

  /** The form that asked shows the reason of a failure. The list does not say it again. */
  async function save<Result extends SaveContentResult | UpdateContentResult>(
    send: (contentApi: WindowSona['content']) => Promise<Result>,
    fallback: string,
  ) {
    const failure = (message: string) => ({ ok: false as const, reason: 'invalid-input' as const, message })
    const contentApi = getContentApi()
    if (!contentApi) {
      return failure(NOT_READY_MESSAGE)
    }

    try {
      const result = await send(contentApi)
      if (result.ok) {
        setSelectedBlocks(result.blocks)
        // It is saved, also when the list does not load now.
        await refreshItems(result.item.id).catch((error) =>
          setErrorMessage(explainError(error, 'The lessons could not be loaded.')),
        )
      }
      return result
    } catch (error) {
      return failure(explainError(error, fallback))
    }
  }

  const importSrt = (input: ImportSrtInput): Promise<SaveContentResult> =>
    save((contentApi) => contentApi.importSrt(input), 'The subtitles were not added.')
  const createArticleFromPaste = (input: CreateArticleFromPasteInput): Promise<SaveContentResult> =>
    save((contentApi) => contentApi.createArticleFromPaste(input), 'The text was not saved.')
  const createArticleFromUrl = (input: CreateArticleFromUrlInput): Promise<SaveContentResult> =>
    save((contentApi) => contentApi.createArticleFromUrl(input), 'Sona could not get this page.')
  const generatePracticeSentences = (input: GeneratePracticeSentencesInput): Promise<SaveContentResult> =>
    save(
      (contentApi) => contentApi.generatePracticeSentences(input),
      'Sona could not make the sentences right now.',
    )
  const updateContent = (input: UpdateContentInput): Promise<UpdateContentResult> =>
    save((contentApi) => contentApi.updateContent(input), 'Your changes were not saved.')

  return {
    createArticleFromPaste,
    createArticleFromUrl,
    generatePracticeSentences,
    importSrt,
    updateContent,
    items,
    selectedBlocks,
    selectedItem,
    queryState: {
      filter,
      search,
      sort,
      resultCount: items.length,
      totalCount: catalogItems.length,
    },
    errorMessage,
    blocksErrorMessage,
    reload,
    isLoadingBlocks,
    isLoadingItems,
    selectItem: setSelectedItemId,
    setFilter,
    setSearch,
    setSort,
    deleteContent,
  };
}