import type { MeaningLanguage } from "@sona/domain/content/meaning-language";
import type { WrittenWordType } from "@sona/domain/content/word-type";

export interface ReadingAnnotationLookupRequest {
  language: MeaningLanguage;
  token: string;
  sentenceContext: string;
  canonicalForm?: string;
}

export interface ReadingGrammarExplanationRequest extends ReadingAnnotationLookupRequest {
  canonicalForm: string;
}

export interface ReadingWordTypeRequest extends ReadingAnnotationLookupRequest {
  /** The saved one, that the learner sees. */
  meaning: string;
}

export interface ReadingAnnotationResponse {
  canonicalForm: string;
  surface: string;
  meaning: string;
  romanization: string;
  pattern: string;
  register: string;
  sentenceTranslation: string;
  grammarExplanation: string | null;
  modelId: string;
  responseJson: string;
}

export interface ReadingAnnotationProviderAdapter {
  id: "claude";
  modelId: string;
  lookupWord(
    request: ReadingAnnotationLookupRequest,
  ): Promise<ReadingAnnotationResponse>;
  /** Only the kind and the basic form, for an answer from before. */
  writeWordType(request: ReadingWordTypeRequest): Promise<WrittenWordType>;
  explainGrammar(
    request: ReadingGrammarExplanationRequest,
  ): Promise<ReadingAnnotationResponse>;
}
