import { createContext, useContext, useMemo } from "react";
import el from "@/data/locales/el.json";
import fr from "@/data/locales/fr.json";
import de from "@/data/locales/de.json";
import es from "@/data/locales/es.json";
import it from "@/data/locales/it.json";
import nl from "@/data/locales/nl.json";
import zh from "@/data/locales/zh.json";
import ja from "@/data/locales/ja.json";
import ko from "@/data/locales/ko.json";
import hi from "@/data/locales/hi.json";

export const LANGUAGES: Record<string, string> = {
  en: "English", el: "Ελληνικά (Greek)", fr: "Français (French)", de: "Deutsch (German)", es: "Español (Spanish)",
  it: "Italiano (Italian)", nl: "Nederlands (Dutch)", zh: "中文 (Chinese)", ja: "日本語 (Japanese)", ko: "한국어 (Korean)", hi: "हिन्दी (Hindi)",
};
const DICTS: Record<string, Record<string, string>> = { el, fr, de, es, it, nl, zh, ja, ko, hi };

export type Params = Record<string, string | number>;
/** Translate an English UI string (the key) into the chosen language; {name} placeholders are filled from params. */
export function translate(lang: string, key: string, params?: Params): string {
  let s = lang === "en" ? key : (DICTS[lang]?.[key] ?? key);
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
export type T = (key: string, params?: Params) => string;
export const LangContext = createContext("en");
export function useT(): T { const lang = useContext(LangContext); return useMemo<T>(() => (k, p) => translate(lang, k, p), [lang]); }
/** Marks a string for translation without translating it yet (translated later with t). */
export const tk = (s: string) => s;
