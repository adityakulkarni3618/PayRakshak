import en from "./locales/en.json";
import hi from "./locales/hi.json";
import mr from "./locales/mr.json";
import bn from "./locales/bn.json";

export type Lang = "en" | "hi" | "mr" | "bn";

/**
 * Static hardcoded UI string dictionaries backed by JSON locale files.
 * Language switching updates only the UI chrome synchronously without calling any AI model.
 */
export const STRINGS: Record<Lang, Record<string, string>> = {
  en,
  hi,
  mr,
  bn,
};
