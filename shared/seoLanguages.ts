export const SEO_LANGUAGES = [
  { slug: "english", name: "English", adjective: "English", highlights: ["conversation", "business English", "interview preparation"] },
  { slug: "spanish", name: "Spanish", adjective: "Spanish", highlights: ["conversation", "travel Spanish", "grammar"] },
  { slug: "french", name: "French", adjective: "French", highlights: ["conversation", "business French", "exam preparation"] },
  { slug: "swahili", name: "Swahili", adjective: "Swahili", highlights: ["East African conversation", "travel", "workplace communication"] },
  { slug: "mandarin", name: "Mandarin Chinese", adjective: "Mandarin", highlights: ["speaking", "tones and pronunciation", "business Mandarin"] },
  { slug: "arabic", name: "Arabic", adjective: "Arabic", highlights: ["Modern Standard Arabic", "conversation", "reading"] },
  { slug: "hindi", name: "Hindi", adjective: "Hindi", highlights: ["conversation", "pronunciation", "reading"] },
  { slug: "german", name: "German", adjective: "German", highlights: ["conversation", "grammar", "work and study"] },
  { slug: "portuguese", name: "Portuguese", adjective: "Portuguese", highlights: ["conversation", "travel", "pronunciation"] },
  { slug: "japanese", name: "Japanese", adjective: "Japanese", highlights: ["conversation", "writing systems", "business Japanese"] },
  { slug: "korean", name: "Korean", adjective: "Korean", highlights: ["conversation", "Hangul", "pronunciation"] },
  { slug: "chinese", name: "Chinese", adjective: "Chinese", highlights: ["Mandarin conversation", "tones", "business communication"] },
] as const;

export type SeoLanguage = (typeof SEO_LANGUAGES)[number];

export function findSeoLanguage(slug: string) {
  return SEO_LANGUAGES.find(language => language.slug === slug.toLowerCase());
}
