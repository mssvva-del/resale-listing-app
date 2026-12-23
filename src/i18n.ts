// Interface language and the country where the person sells are two things: an English speaker in Madrid sells in Spanish and in euros.
import { MARKETS, setMarket } from './core';
import { en } from './lang/en';
import { es, type Str } from './lang/es';
import { de } from './lang/de';
import { fr } from './lang/fr';
import { it } from './lang/it';
import { nl } from './lang/nl';
import { pl } from './lang/pl';
import { pt } from './lang/pt';

const ALL: Record<string, Str> = { es, en, fr, it, de, pt, pl, nl };
export const LANGS: [string, string][] = [['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['it', 'Italiano'], ['de', 'Deutsch'], ['pt', 'Português'], ['pl', 'Polski'], ['nl', 'Nederlands']];
export const COUNTRIES: [string, string][] = [['en', 'United Kingdom'], ['es', 'España'], ['fr', 'France'], ['it', 'Italia'], ['de', 'Deutschland'], ['pt', 'Portugal'], ['pl', 'Polska'], ['nl', 'Nederland']];
export let L = 'es', T: Str = es;
/** ?l=fr from the site page, else the device language, else English. */
export function guess(): string {
  const q = typeof location !== 'undefined' && location.search ? new URLSearchParams(location.search).get('l') : null;
  return [q, Intl.DateTimeFormat().resolvedOptions().locale, typeof navigator !== 'undefined' ? navigator.language : ''].map((x) => (x ?? '').slice(0, 2)).find((x) => ALL[x]) ?? 'en';
}
export function apply(lang?: string, market?: string) { L = lang && ALL[lang] ? lang : guess(); T = ALL[L]; setMarket(market && MARKETS[market] ? market : L); if (typeof document !== 'undefined' && document.documentElement) { document.documentElement.lang = L; document.title = T.name; } }
