import type { MeaningLanguage } from "@sona/domain/content/meaning-language";

export interface ReadingAnnotationLookupRequest {
  language: MeaningLanguage;
  token: string;
  sentenceContext: string;
  canonicalForm?: string;
}

export interface ReadingGrammarExplanationRequest extends ReadingAnnotationLookupRequest {
  canonicalForm: string;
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
  explainGrammar(
    request: ReadingGrammarExplanationRequest,
  ): Promise<ReadingAnnotationResponse>;
}
