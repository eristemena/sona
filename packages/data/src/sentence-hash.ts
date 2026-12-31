import { createHash } from "node:crypto";

/** The key of a sentence. A saved word and a card find each other with it. */
export function hashSentenceContext(sentenceContext: string): string {
  return createHash("sha256").update(sentenceContext.trim().replace(/\s+/g, " ")).digest("hex");
}
