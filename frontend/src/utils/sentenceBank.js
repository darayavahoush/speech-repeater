// Hand-picked practice sentences, each with the pictograms that show it exactly.
// Typing one of these (any of its languages) skips the AI picture: the pictures below are used instead,
// so the match is always right. Every word in `pics` has a pictogram in pictogramMap.json.
import pictogramMap from "./pictogramMap.json";

const ID = {};
for (const [key, id] of Object.entries(pictogramMap)) {
  const w = key.split(":")[1];
  if (!(w in ID)) ID[w] = id;
}

// For Hindi and Kannada: the sentence word that goes with each picture, as [word, its position in the sentence].
// Word order differs from English, so this is written by hand.
const TOK = {
  "I want water": { hi: { water: ["पानी", 1] }, kn: { water: ["ನೀರು", 1] } },
  "This is my ball": { hi: { ball: ["गेंद", 2] }, kn: { ball: ["ಚೆಂಡು", 2] } },
  "The dog is running": { hi: { dog: ["कुत्ता", 0], run: ["भाग", 1] }, kn: { dog: ["ನಾಯಿ", 0], run: ["ಓಡುತ್ತಿದೆ", 1] } },
  "The cat is sleeping": { hi: { cat: ["बिल्ली", 0], sleep: ["सो", 1] }, kn: { cat: ["ಬೆಕ್ಕು", 0], sleep: ["ಮಲಗಿದೆ", 1] } },
  "The bird can fly": { hi: { bird: ["चिड़िया", 0], fly: ["उड़", 1] }, kn: { bird: ["ಹಕ್ಕಿ", 0], fly: ["ಹಾರುತ್ತದೆ", 1] } },
  "Open the door": { hi: { open: ["खोलो", 1], door: ["दरवाज़ा", 0] }, kn: { open: ["ತೆರೆಯಿರಿ", 1], door: ["ಬಾಗಿಲು", 0] } },
  "The baby is crying": { hi: { baby: ["बच्चा", 0], cry: ["रो", 1] }, kn: { baby: ["ಮಗು", 0], cry: ["ಅಳುತ್ತಿದೆ", 1] } },
};

export const SENTENCE_BANK = [
  { en: "I want water", hi: "मुझे पानी चाहिए", kn: "ನನಗೆ ನೀರು ಬೇಕು", pics: ["water"] },
  { en: "This is my ball", hi: "यह मेरी गेंद है", kn: "ಇದು ನನ್ನ ಚೆಂಡು", pics: ["ball"] },
  { en: "The dog is running", hi: "कुत्ता भाग रहा है", kn: "ನಾಯಿ ಓಡುತ್ತಿದೆ", pics: ["dog", "run"] },
  { en: "The cat is sleeping", hi: "बिल्ली सो रही है", kn: "ಬೆಕ್ಕು ಮಲಗಿದೆ", pics: ["cat", "sleep"] },
  { en: "The bird can fly", hi: "चिड़िया उड़ सकती है", kn: "ಹಕ್ಕಿ ಹಾರುತ್ತದೆ", pics: ["bird", "fly"] },
  { en: "Open the door", hi: "दरवाज़ा खोलो", kn: "ಬಾಗಿಲು ತೆರೆಯಿರಿ", pics: ["open", "door"] },
  { en: "The baby is crying", hi: "बच्चा रो रहा है", kn: "ಮಗು ಅಳುತ್ತಿದೆ", pics: ["baby", "cry"] },
  { en: "I drink milk", pics: ["drink", "milk"] },
  { en: "The boy kicks the ball", pics: ["boy", "kick", "ball"] },
  { en: "The girl reads a book", pics: ["girl", "read", "book"] },
  { en: "Mama gives me juice", pics: ["mama", "give", "juice"] },
  { en: "The frog can jump", pics: ["frog", "jump"] },
  { en: "The duck can swim", pics: ["duck", "swim"] },
  { en: "The rabbit eats a carrot", pics: ["rabbit", "eat", "carrot"] },
  { en: "Let's sing and dance", pics: ["sing", "dance"] },
  { en: "I ride a bicycle", pics: ["ride", "bicycle"] },
].map((s) => ({ ...s, tok: TOK[s.en] || {}, pics: s.pics.map((word) => ({ word, id: ID[word] })).filter((p) => p.id) }));

const norm = (s) => String(s || "").toLowerCase().replace(/[.!?,।"'’]/g, "").replace(/\s+/g, " ").trim();

const BY_TEXT = new Map();
for (const s of SENTENCE_BANK) for (const k of ["en", "hi", "kn"]) if (s[k]) BY_TEXT.set(norm(s[k]), s);

// The bank entry for what was typed, or null.
export function curatedFor(text) {
  return BY_TEXT.get(norm(text)) || null;
}

// Sentences to offer as tap-to-fill chips: the first `n` that exist in this language.
export function bankChips(language, n = 6) {
  const k = language === "hindi" ? "hi" : language === "kannada" ? "kn" : "en";
  return SENTENCE_BANK.filter((s) => s[k]).slice(0, n).map((s) => s[k]);
}
