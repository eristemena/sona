/** Without any Korean letter, a line has no squares and no English of its own. */
export const hasKorean = (text: string) => /[가-힣ㄱ-ㆎ]/.test(text)
