import { AppLanguage } from '../types';
import { latinToCyrillicUz } from '../utils/uzbekScript';

export type QuizDeckId = 'prayer' | 'quran' | 'prophets' | 'worship' | 'scholars' | 'ethics';

export interface QuizDeckMeta {
  id: QuizDeckId;
  title: Record<AppLanguage, string>;
  subtitle: Record<AppLanguage, string>;
  accent: 'emerald' | 'amber' | 'sky' | 'violet' | 'rose' | 'teal';
}

export const QUIZ_DECKS: QuizDeckMeta[] = [
  {
    id: 'prayer',
    title: {
      uz_lat: 'Tahorat va Namoz',
      uz_cyr: 'Таҳорат ва Намоз',
      ru: 'Тахарат и Намаз',
      en: 'Wudu & Prayer',
    },
    subtitle: {
      uz_lat: 'Hanafiy fiqhi asoslari',
      uz_cyr: 'Ҳанафий фиқҳи асослари',
      ru: 'Основы ханафитского фикха',
      en: 'Hanafi fiqh essentials',
    },
    accent: 'emerald',
  },
  {
    id: 'quran',
    title: {
      uz_lat: "Qur'oni Karim",
      uz_cyr: 'Қуръони Карим',
      ru: 'Священный Коран',
      en: 'Holy Quran',
    },
    subtitle: {
      uz_lat: 'Suralar, oyatlar va faktlar',
      uz_cyr: 'Суралар, оятлар ва фактлар',
      ru: 'Суры, аяты и знания',
      en: 'Surahs, ayahs & facts',
    },
    accent: 'amber',
  },
  {
    id: 'prophets',
    title: {
      uz_lat: "Payg'ambarlar tarixi",
      uz_cyr: 'Пайғамбарлар тарихи',
      ru: 'История пророков',
      en: 'Prophets & Seerah',
    },
    subtitle: {
      uz_lat: 'Siyrat va muborak qissalar',
      uz_cyr: 'Сийрат ва муборак қиссалар',
      ru: 'Сира и истории пророков',
      en: 'Seerah & noble stories',
    },
    accent: 'sky',
  },
  {
    id: 'worship',
    title: {
      uz_lat: 'Ramazon, Zakot & Zikr',
      uz_cyr: 'Рамазон, Закот & Зикр',
      ru: 'Рамадан, Закят и Зикр',
      en: 'Ramadan, Zakat & Dhikr',
    },
    subtitle: {
      uz_lat: 'Ibodat va iymon arkonlari',
      uz_cyr: 'Ибодат ва иймон арконлари',
      ru: 'Столпы веры и поклонения',
      en: 'Pillars of faith & ibadah',
    },
    accent: 'violet',
  },
  {
    id: 'scholars',
    title: {
      uz_lat: 'Sahobalar va Allomalar',
      uz_cyr: 'Саҳобалар ва Алломалар',
      ru: 'Сподвижники и Учёные',
      en: 'Companions & Scholars',
    },
    subtitle: {
      uz_lat: 'Buyuk sahobalar va Movarounnahr ulamolari',
      uz_cyr: 'Буюк саҳобалар ва Мовароуннаҳр уламолари',
      ru: 'Сподвижники и великие имамы Мавераннахра',
      en: 'Noble Sahabah & great scholars of Transoxiana',
    },
    accent: 'rose',
  },
  {
    id: 'ethics',
    title: {
      uz_lat: 'Islom Odobi va Axloq',
      uz_cyr: 'Ислом Одоби ва Ахлоқ',
      ru: 'Исламский Адаб и Нрав',
      en: 'Islamic Ethics & Manners',
    },
    subtitle: {
      uz_lat: 'Ota-ona haqqi, sunnat odoblari va muomala',
      uz_cyr: 'Ота-она ҳаққи, суннат одоблари ва муомала',
      ru: 'Права родителей, суннаты дня и благой нрав',
      en: 'Parents, daily Sunnahs & noble character',
    },
    accent: 'teal',
  },
];

export interface LocalizedQuizQuestion {
  id: string;
  deck: QuizDeckId;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  source: string;
}

interface RawQuestion {
  id: string;
  deck: QuizDeckId;
  correctIndex: 0 | 1 | 2 | 3;
  uz: { q: string; opts: [string, string, string, string]; exp: string };
  en: { q: string; opts: [string, string, string, string]; exp: string };
  ru: { q: string; opts: [string, string, string, string]; exp: string };
  src?: { uz: string; en: string; ru: string };
}

import { TOTAL_KNOWLEDGE_QUESTIONS } from './knowledgeQuizMeta';

export { TOTAL_KNOWLEDGE_QUESTIONS };

interface KnowledgeQuizDataset {
  questions: RawQuestion[];
  sources: Record<string, { uz: string; en: string; ru: string }>;
}

let quizDatasetCache: KnowledgeQuizDataset | null = null;
let quizDatasetPromise: Promise<KnowledgeQuizDataset> | null = null;

export function getCachedKnowledgeQuestions(
  lang: AppLanguage,
  deck?: QuizDeckId
): LocalizedQuizQuestion[] {
  if (!quizDatasetCache) return [];
  return localizeQuizQuestions(quizDatasetCache, lang, deck);
}

export async function loadKnowledgeQuestions(
  lang: AppLanguage,
  deck?: QuizDeckId
): Promise<LocalizedQuizQuestion[]> {
  if (!quizDatasetCache) {
    if (!quizDatasetPromise) {
      quizDatasetPromise = fetch('/data/knowledge-quiz.json')
        .then((res) => {
          if (!res.ok) throw new Error('Failed to load quiz dataset');
          return res.json() as Promise<KnowledgeQuizDataset>;
        })
        .then((data) => {
          quizDatasetCache = {
            questions: Array.isArray(data?.questions) ? data.questions : [],
            sources: data?.sources || {},
          };
          return quizDatasetCache;
        })
        .catch((err) => {
          quizDatasetPromise = null;
          throw err;
        });
    }
    await quizDatasetPromise;
  }
  return quizDatasetCache ? localizeQuizQuestions(quizDatasetCache, lang, deck) : [];
}

function localizeQuizQuestions(
  dataset: KnowledgeQuizDataset,
  lang: AppLanguage,
  deck?: QuizDeckId
): LocalizedQuizQuestion[] {
  const source = deck ? dataset.questions.filter((q) => q.deck === deck) : dataset.questions;
  return source.map((item) => {
    const srcObj = item.src || dataset.sources[item.id] || {
      uz: 'Islomiy manbalar',
      en: 'Islamic sources',
      ru: 'Исламские источники',
    };
    if (lang === 'en') {
      return {
        id: item.id,
        deck: item.deck,
        question: item.en.q,
        options: item.en.opts,
        correctIndex: item.correctIndex,
        explanation: item.en.exp,
        source: srcObj.en,
      };
    }
    if (lang === 'ru') {
      return {
        id: item.id,
        deck: item.deck,
        question: item.ru.q,
        options: item.ru.opts,
        correctIndex: item.correctIndex,
        explanation: item.ru.exp,
        source: srcObj.ru,
      };
    }
    if (lang === 'uz_cyr') {
      return {
        id: item.id,
        deck: item.deck,
        question: latinToCyrillicUz(item.uz.q),
        options: [
          latinToCyrillicUz(item.uz.opts[0]),
          latinToCyrillicUz(item.uz.opts[1]),
          latinToCyrillicUz(item.uz.opts[2]),
          latinToCyrillicUz(item.uz.opts[3]),
        ],
        correctIndex: item.correctIndex,
        explanation: latinToCyrillicUz(item.uz.exp),
        source: latinToCyrillicUz(srcObj.uz),
      };
    }
    return {
      id: item.id,
      deck: item.deck,
      question: item.uz.q,
      options: item.uz.opts,
      correctIndex: item.correctIndex,
      explanation: item.uz.exp,
      source: srcObj.uz,
    };
  });
}
