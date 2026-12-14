export const ALL_LANGUAGES = [
  // African — West
  "Afrikaans", "Bambara", "Ewe", "Fula (Fulani)", "Hausa", "Igbo",
  "Krio", "Mandinka", "Mende", "Moore", "Susu", "Temne", "Twi (Akan)",
  "Wolof", "Yoruba", "Zarma",

  // African — East
  "Amharic", "Dinka", "Kikuyu", "Kinyarwanda", "Kirundi", "Luo",
  "Luganda", "Nuer", "Oromo", "Somali", "Swahili", "Tigrinya",

  // African — Central
  "Kongo", "Lingala", "Sango", "Tshiluba",

  // African — Southern
  "Ndebele", "Sepedi (Northern Sotho)", "Sesotho (Southern Sotho)",
  "Setswana", "Shona", "Siswati (Swazi)", "Tsonga", "Tshivenda",
  "Xhosa", "Zulu",

  // African — Other
  "Malagasy", "Tigre",

  // Arabic varieties
  "Arabic (Egyptian)", "Arabic (Gulf)", "Arabic (Levantine)",
  "Arabic (Modern Standard)", "Arabic (Moroccan)", "Arabic (Sudanese)",

  // Asian — East
  "Chinese (Cantonese)", "Chinese (Mandarin)", "Japanese", "Korean",
  "Mongolian", "Tibetan", "Uyghur",

  // Asian — South
  "Assamese", "Bengali", "Dogri", "Gujarati", "Hindi", "Kannada",
  "Kashmiri", "Konkani", "Maithili", "Malayalam", "Manipuri (Meitei)",
  "Marathi", "Nepali", "Odia (Oriya)", "Punjabi", "Santali",
  "Sindhi", "Sinhala", "Tamil", "Telugu", "Urdu",

  // Asian — Southeast
  "Acehnese", "Balinese", "Buginese", "Burmese", "Cebuano",
  "Filipino (Tagalog)", "Ilocano", "Indonesian", "Javanese",
  "Khmer", "Lao", "Malay", "Minangkabau", "Sundanese", "Thai",
  "Vietnamese",

  // Central & West Asian
  "Armenian", "Azerbaijani", "Balochi", "Georgian", "Kazakh",
  "Kurdish", "Kyrgyz", "Pashto", "Persian (Dari)", "Persian (Farsi)",
  "Tajik", "Turkish", "Turkmen", "Uzbek",

  // European — Germanic
  "Danish", "Dutch", "English", "Faroese", "German", "Icelandic",
  "Luxembourgish", "Norwegian (Bokmål)", "Norwegian (Nynorsk)",
  "Swedish", "Yiddish",

  // European — Romance
  "Catalan", "French", "Galician", "Italian", "Latin", "Occitan",
  "Portuguese (Brazilian)", "Portuguese (European)", "Romanian",
  "Spanish",

  // European — Slavic
  "Belarusian", "Bosnian", "Bulgarian", "Croatian", "Czech",
  "Macedonian", "Polish", "Russian", "Serbian", "Slovak",
  "Slovenian", "Sorbian (Upper)", "Ukrainian",

  // European — Celtic
  "Breton", "Cornish", "Irish (Gaelic)", "Manx", "Scottish Gaelic",
  "Welsh",

  // European — Baltic & Other
  "Albanian", "Basque", "Estonian", "Finnish", "Greek", "Hungarian",
  "Latvian", "Lithuanian", "Maltese", "Romani",

  // European — Other regional
  "Chechen", "Chuvash", "Ossetian", "Tatar",

  // Middle Eastern
  "Hebrew", "Kurdish (Sorani)", "Syriac",

  // Pacific
  "Chamorro", "Fijian", "Hawaiian", "Māori", "Marshallese",
  "Pohnpeian", "Samoan", "Tahitian", "Tok Pisin", "Tongan",

  // Americas — Indigenous
  "Aymara", "Cherokee", "Guaraní", "Haitian Creole", "Nahuatl",
  "Navajo", "Quechua",

  // Constructed / International
  "Esperanto",

  // Sign Languages
  "American Sign Language (ASL)", "Australian Sign Language (Auslan)",
  "British Sign Language (BSL)", "International Sign (IS)",
].filter((v, i, a) => a.indexOf(v) === i).sort();

export const BROWSE_FILTERS = [
  "All",
  "Arabic (Modern Standard)", "Assamese", "Bengali",
  "Chinese (Cantonese)", "Chinese (Mandarin)",
  "Dutch", "Esperanto", "Fijian", "Filipino (Tagalog)",
  "French", "German", "Greek", "Guaraní", "Hausa", "Hebrew",
  "Hindi", "Indonesian", "Italian", "Japanese", "Kikuyu",
  "Korean", "Luganda", "Malay", "Māori", "Persian (Farsi)",
  "Polish", "Portuguese (Brazilian)", "Portuguese (European)",
  "Punjabi", "Quechua", "Russian", "Samoan", "Spanish",
  "Swahili", "Tamil", "Thai", "Tok Pisin", "Turkish",
  "Ukrainian", "Urdu", "Vietnamese", "Wolof", "Yoruba", "Zulu",
];
