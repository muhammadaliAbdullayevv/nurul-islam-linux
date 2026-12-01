import { AppLanguage } from '../types';
import { latinToCyrillicUz } from '../utils/uzbekScript';

export type ScholarId =
  | 'yassaviy'
  | 'naqshband'
  | 'navoiy'
  | 'gulxaniy'
  | 'olloyor'
  | 'gijduvoniy'
  | 'buxoriy'
  | 'moturidiy'
  | 'marginoniy';

export type WisdomTopicId = 'tawhid' | 'qalb' | 'odob' | 'ilm' | 'mehnat' | 'nafs';

export interface LocalizedTriple {
  uz: string;
  en: string;
  ru: string;
}

export interface WisdomScholarRaw {
  id: ScholarId;
  years: string;
  accent: 'emerald' | 'amber' | 'teal' | 'indigo' | 'rose' | 'sky' | 'violet' | 'lime' | 'orange';
  name: LocalizedTriple;
  title: LocalizedTriple;
  place: LocalizedTriple;
  masterwork: LocalizedTriple;
  bio: LocalizedTriple;
}

export interface WisdomEntryRaw {
  id: string;
  scholarId: ScholarId;
  topic: WisdomTopicId;
  isVerse?: boolean;
  work: LocalizedTriple;
  heading: LocalizedTriple;
  original?: string;
  excerpt: LocalizedTriple;
  sharh: LocalizedTriple;
}

export interface LocalizedScholar {
  id: ScholarId;
  years: string;
  accent: WisdomScholarRaw['accent'];
  name: string;
  title: string;
  place: string;
  masterwork: string;
  bio: string;
}

export interface LocalizedWisdomEntry {
  id: string;
  scholarId: ScholarId;
  topic: WisdomTopicId;
  isVerse: boolean;
  work: string;
  heading: string;
  original?: string;
  excerpt: string;
  sharh: string;
}

export function pickLocalized(triple: LocalizedTriple, lang: AppLanguage): string {
  if (lang === 'en') return triple.en;
  if (lang === 'ru') return triple.ru;
  if (lang === 'uz_cyr') return latinToCyrillicUz(triple.uz);
  return triple.uz;
}

export const WISDOM_TOPICS: Array<{ id: WisdomTopicId; label: LocalizedTriple }> = [
  { id: 'tawhid', label: { uz: 'Tavhid & Iymon', en: 'Tawhid & Faith', ru: 'Таухид и Вера' } },
  { id: 'qalb', label: { uz: 'Qalb & Zikr', en: 'Heart & Dhikr', ru: 'Сердце и Зикр' } },
  { id: 'odob', label: { uz: 'Odob & Axloq', en: 'Adab & Ethics', ru: 'Адаб и Нрав' } },
  { id: 'ilm', label: { uz: 'Ilm & Hikmat', en: 'Knowledge', ru: 'Знания' } },
  { id: 'mehnat', label: { uz: 'Halol Mehnat', en: 'Halal Work', ru: 'Халяльный труд' } },
  { id: 'nafs', label: { uz: 'Nafs Tarbiyasi', en: 'Self-Discipline', ru: 'Воспитание нафса' } },
];

export const WISDOM_SCHOLARS: WisdomScholarRaw[] = [
  {
    id: 'yassaviy',
    years: '1093–1166',
    accent: 'emerald',
    name: { uz: 'Xoja Ahmad Yassaviy', en: 'Khoja Ahmad Yasawi', ru: 'Ходжа Ахмад Яссави' },
    title: { uz: 'Piri Turkiston · Sulton ul-Orifin', en: 'Pir of Turkistan · Master of Wisdom', ru: 'Пир Туркестана · Султан арифов' },
    place: { uz: 'Sayram / Yassi (Turkiston)', en: 'Sayram / Yasi (Turkistan)', ru: 'Сайрам / Ясы (Туркестан)' },
    masterwork: { uz: 'Devoni Hikmat', en: 'Diwan-i Hikmat', ru: 'Диван-и Хикмат' },
    bio: {
      uz: "Markaziy Osiyo turkiy xalqlari orasida islomiy axloq, qalb pokligi, kamtarlik va tavhid ruhini sodda turkiy she'riyat — «Hikmatlar» orqali yoygan buyuk mutasavvif va shoir. Ustozi Yusuf Hamadoniy tarbiyasida kamol topgan.",
      en: 'Great Central Asian spiritual master and Turkic poet who spread Tawhid, humility, compassion, and purification of the heart through accessible Turkic poetry known as Diwan-i Hikmat.',
      ru: 'Великий духовный наставник и тюркский поэт Центральной Азии, распространивший ценности таухида, смирения, милосердия и чистоты сердца через знаменитые стихи «Диван-и Хикмат».',
    },
  },
  {
    id: 'naqshband',
    years: '1318–1389',
    accent: 'amber',
    name: { uz: 'Bahouddin Naqshband', en: 'Bahauddin Naqshband', ru: 'Бахауддин Накшбанд' },
    title: { uz: 'Hazrat Shohi Naqshband · Xojai Buzrug', en: 'Shah-i Naqshband · Great Master', ru: 'Шах-и Накшбанд · Великий Наставник' },
    place: { uz: 'Qasri Hinduvon (Buxoro)', en: 'Qasr-i Hinduwan (Bukhara)', ru: 'Каср-и Хиндуван (Бухара)' },
    masterwork: { uz: 'Kalimoti Qudsiya · «Dil ba yoru, dast ba kor»', en: 'Sacred Principles · Heart with God, Hands at Work', ru: 'Священные принципы · Сердце с Богом, руки в труде' },
    bio: {
      uz: "Jahonga mashhur Naqshbandiya ta'limotining asoschisi. Zohidlikni tarkidunyochilikda emas, balki halol kasb, jamiyatga xizmat, sunnatga qat'iy amal va qalbda Allohni doimiy zikr etishda ko'rgan.",
      en: 'Founder of the world-renowned Naqshbandi spiritual path of Bukhara. He taught that true spirituality lies not in abandoning society, but in earning halal bread, serving people, following the Sunnah, and keeping the heart anchored in Allah.',
      ru: 'Основатель всемирно известного бухарского учения Накшбандия. Учил, что истинная духовность заключается не в отшельничестве, а в халяльном труде, служении людям, следовании Сунне и постоянном поминании Аллаха в сердце.',
    },
  },
  {
    id: 'navoiy',
    years: '1441–1501',
    accent: 'indigo',
    name: { uz: 'Hazrat Alisher Navoiy', en: 'Mir Alisher Navoi', ru: 'Мир Алишер Навои' },
    title: { uz: "Nizomiddin · O'zbek adabiyoti sultoni", en: 'Nizamuddin · Sultan of Turkic Literature', ru: 'Низамуддин · Султан тюркской поэзии' },
    place: { uz: 'Hirot (Temuriylar davlati)', en: 'Herat (Timurid Era)', ru: 'Герат (Эпоха Тимуридов)' },
    masterwork: { uz: "Arba'in (Qirq Hadis) · Mahbub ul-Qulub", en: "Arba'in (40 Hadiths) · Mahbub al-Qulub", ru: 'Арбаин (40 хадисов) · Махбуб аль-Кулуб' },
    bio: {
      uz: "Naqshbandiya tariqatining yirik namoyandasi, mutafakkir, davlat arbobi va shoir. «Arba'in» asarida Payg'ambarimizning ﷺ 40 ta sahih hadisini go'zal o'zbekcha to'rtliklarda talqin qilgan, «Mahbub ul-Qulub»da esa yuksak insoniy odoblarni bayon etgan.",
      en: 'Statesman, thinker, and supreme poet of the Uzbek language who followed the Naqshbandi tradition. In Arba’in he rendered 40 Prophetic hadiths into luminous Uzbek quatrains, and in Mahbub al-Qulub distilled timeless ethics.',
      ru: 'Великий мыслитель, поэт и последователь традиции Накшбандия. В труде «Арбаин» поэтически переложил 40 достоверных хадисов Пророка ﷺ на тюркский язык, а в «Махбуб аль-Кулуб» раскрыл высшие нормы благонравия.',
    },
  },
  {
    id: 'gulxaniy',
    years: '1770–1827',
    accent: 'orange',
    name: { uz: 'Muhammad Sharif Gulxaniy', en: 'Muhammad Sharif Gulkhani', ru: 'Мухаммад Шариф Гульхани' },
    title: { uz: "Qo'qon adabiy muhiti · Masalnavis alloma", en: 'Master of Uzbek Fables & Proverbs', ru: 'Мастер узбекской притчи и пословиц' },
    place: { uz: "Qo'qon (Farg'ona vodiysi)", en: 'Kokand (Fergana Valley)', ru: 'Коканд (Ферганская долина)' },
    masterwork: { uz: 'Zarbulmasal · G‘azallar', en: 'Zarbulmasal (Book of Parables) · Ghazals', ru: 'Зарбулмасал (Свод притч) · Газели' },
    bio: {
      uz: "O'zbek mumtoz adabiyotining yorqin vakili, Qo'qon adabiy muhitining mashhur shoiri va masalnavisi. 400 dan ortiq xalq maqoli va o'tkir axloqiy masallarni jamlagan «Zarbulmasal» asari orqali adolat, halollik, kamtarlik, ilm-hunar va hayo qadriyatlarini kuylagan.",
      en: 'Renowned classical Uzbek poet and fabulist of Kokand. Through his masterpiece Zarbulmasal—weaving over 400 folk proverbs and piercing moral parables—he championed honesty, craft, modesty, consultation, and justice.',
      ru: 'Выдающийся узбекский поэт и баснописец Кокандской литературной школы. В бессмертном труде «Зарбулмасал», объединившем более 400 народных пословиц и притч, воспел справедливость, честность, мастерство и скромность.',
    },
  },
  {
    id: 'olloyor',
    years: '1644–1721',
    accent: 'teal',
    name: { uz: "So'fi Olloyor", en: 'Sufi Allahyar', ru: 'Суфи Аллаяр' },
    title: { uz: 'Ahli Sunna orifi · Hanafiy-Moturidiy shoir', en: 'Hanafi-Maturidi Scholar & Poet', ru: 'Ханафитско-матуридитский учёный и поэт' },
    place: { uz: "Minglar (Kattaqo'rg'on) / Vaxshivor", en: 'Kattakurgan (Samarkand) / Vakhshivor', ru: 'Каттакурган (Самарканд) / Вахшивор' },
    masterwork: { uz: 'Sabotul Ojizin · Maslakul Muttaqin', en: 'Sabat al-Ajizin · Maslak al-Muttaqin', ru: 'Сабат аль-Аджизин · Маслак аль-Муттакин' },
    bio: {
      uz: "O'zbek xonadonlarida asrlar davomida sevib o'qib kelinayotgan «Sabotul Ojizin» asari muallifi. Ahli Sunna aqidasini, Hanafiy fiqhi odoblarini va qalb pokligini ravon va ta'sirchan baytlarda bayon qilgan.",
      en: 'Beloved Uzbek scholar-poet whose Sabat al-Ajizin has been memorized and cherished in Central Asian homes for centuries, uniting Maturidi creed, Hanafi devotion, and heartfelt spiritual counsel.',
      ru: 'Автор любимого в узбекских семьях на протяжении веков труда «Сабат аль-Аджизин», изложивший в доступных и глубоких стихах акыду Ахль ас-Сунна, фикх и духовное воспитание.',
    },
  },
  {
    id: 'gijduvoniy',
    years: '1103–1179',
    accent: 'violet',
    name: { uz: "Abdulxoliq G'ijduvoniy", en: 'Abdulkhaliq Ghijduwani', ru: 'Абдулхалик Гиждувани' },
    title: { uz: 'Xojai Jahon · Xojagon piri', en: 'Khoja-i Jahan · Master of Khwajagan', ru: 'Ходжа-и Джахан · Наставник Ходжагон' },
    place: { uz: "G'ijduvon (Buxoro)", en: 'Gijduvan (Bukhara)', ru: 'Гиждуван (Бухара)' },
    masterwork: { uz: 'Vasiyatnoma · 8 Kalimoti Qudsiya', en: 'Spiritual Testament · 8 Sacred Principles', ru: 'Васиятнома (Завещание) · 8 принципов' },
    bio: {
      uz: "Buxoroning yetti piri ichida birinchi ulug' ustoz, Xojagon-Naqshbandiya silsilasining asosiy poydevorini qo'ygan alloma. Xafiy (maxfiy) zikr, sunnatga sobitlik, bid'atdan uzoqlik va halol mehnat tamoyillarini ishlab chiqqan.",
      en: 'First of the Seven Pirs of Bukhara and architect of the Khwajagan-Naqshbandi methodology. He established silent remembrance of the heart, strict adherence to Quran and Sunnah, and self-reliant halal livelihood.',
      ru: 'Первый из Семи Пиров Бухары, заложивший фундамент школы Ходжагон-Накшбандия. Установил принципы тихого сердечного зикра, строгой приверженности Сунне и независимого халяльного труда.',
    },
  },
  {
    id: 'buxoriy',
    years: '810–870',
    accent: 'sky',
    name: { uz: 'Imom al-Buxoriy', en: 'Imam al-Bukhari', ru: 'Имам аль-Бухари' },
    title: { uz: "Amirul Mo'minin fil-Hadis", en: 'Commander of the Faithful in Hadith', ru: 'Повелитель правоверных в хадисоведении' },
    place: { uz: 'Buxoro / Xartang (Samarqand)', en: 'Bukhara / Khartang (Samarkand)', ru: 'Бухара / Хартанг (Самарканд)' },
    masterwork: { uz: 'Al-Jomi as-Sahih · Al-Adab al-Mufrad', en: 'Sahih al-Bukhari · Al-Adab al-Mufrad', ru: 'Сахих аль-Бухари · Аль-Адаб аль-Муфрад' },
    bio: {
      uz: "Butun islom olamida Qur'oni Karimdan keyingi eng sahih manba sanalgan «Sahihul Buxoriy» hamda go'zal axloq va odoblar majmuasi — «Al-Adab al-Mufrad» asari muallifi. Taqvo, xolislik va ilm fidoyiligining oliy namunasi.",
      en: 'Author of Sahih al-Bukhari—the most authentic collection of Prophetic traditions—and Al-Adab al-Mufrad on Islamic manners. A towering symbol of scholarly rigor, scrupulous honesty, and devotion.',
      ru: 'Автор «Сахих аль-Бухари» — самого достоверного свода хадисов после Корана — и книги благонравия «Аль-Адаб аль-Муфрад». Высший образец богобоязненности, честности и служения знанию.',
    },
  },
  {
    id: 'moturidiy',
    years: '870–944',
    accent: 'rose',
    name: { uz: 'Imom al-Moturidiy', en: 'Imam al-Maturidi', ru: 'Имам аль-Матуриди' },
    title: { uz: 'Imomul Hudo · Ahli Sunna imomi', en: 'Imam of Guidance · Sunni Creed Master', ru: 'Имам аль-Худа · Имам акыды Ахль ас-Сунна' },
    place: { uz: 'Moturid (Samarqand)', en: 'Maturid (Samarkand)', ru: 'Матурид (Самарканд)' },
    masterwork: { uz: "Kitob at-Tavhid · Ta'vilot Ahlis-Sunna", en: "Kitab al-Tawhid · Ta'wilat Ahl al-Sunnah", ru: 'Китаб ат-Таухид · Тавилат Ахль ас-Сунна' },
    bio: {
      uz: "Samarqandda yetishib chiqqan buyuk kalom va tafsir imomi, butun Movarounnahr va turkiy olam amal qiladigan Moturidiya aqida maktabi asoschisi. Aql va vahiy uyg'unligi, bag'rikenglik va mo'tadillikni ilmiy asoslab bergan.",
      en: 'Great Samarkand theologian and Quran exegete who formalized the Maturidi Sunni creed followed across Central Asia. He demonstrated the harmony of sound reason and Divine Revelation with balance and mercy.',
      ru: 'Великий самаркандский теолог и толкователь Корана, основатель матуридитской школы акыды. Научно обосновал гармонию разума и Откровения, умеренность и мудрость исламского вероучения.',
    },
  },
  {
    id: 'marginoniy',
    years: '1123–1197',
    accent: 'lime',
    name: { uz: "Burhoniddin al-Marg'inoniy", en: 'Burhanuddin al-Marghinani', ru: 'Бурхануддин аль-Маргинани' },
    title: { uz: 'Shayxul Islom · Sohibul Hidoya', en: 'Shaykh al-Islam · Author of Al-Hidayah', ru: 'Шейх аль-Ислам · Автор «Аль-Хидаи»' },
    place: { uz: "Rishton / Marg'ilon / Samarqand", en: 'Rishtan / Margilan / Samarkand', ru: 'Риштан / Маргилан / Самарканд' },
    masterwork: { uz: 'Al-Hidoya (Hanafiy fiqhi qomusi)', en: 'Al-Hidayah (Encyclopedia of Hanafi Law)', ru: 'Аль-Хидая (Энциклопедия ханафитского фикха)' },
    bio: {
      uz: "Farg'ona vodiysida tug'ilib, Samarqandda ijod qilgan mashhur Hanafiy faqihi. 13 yil davomida doimiy ro'za va taqvo bilan yozgan «Al-Hidoya» asari sakkiz asrdan beri butun dunyo madrasalarida asosiy fiqh darsligi bo'lib kelmoqda.",
      en: 'Illustrious Hanafi jurist born in the Fergana Valley whose masterwork Al-Hidayah—composed over 13 years of fasting and devotion—has served for eight centuries as the premier reference of Hanafi jurisprudence.',
      ru: 'Выдающийся ханафитский факих из Ферганской долины, чей монументальный труд «Аль-Хидая», написанный за 13 лет в посте и благочестии, уже восемь веков остаётся главным учебником ханафитского права.',
    },
  },
];

let wisdomEntriesCache: WisdomEntryRaw[] | null = null;
let wisdomEntriesPromise: Promise<WisdomEntryRaw[]> | null = null;

export function getCachedWisdomEntries(): WisdomEntryRaw[] | null {
  return wisdomEntriesCache;
}

export async function loadWisdomEntries(): Promise<WisdomEntryRaw[]> {
  if (wisdomEntriesCache) return wisdomEntriesCache;
  if (!wisdomEntriesPromise) {
    wisdomEntriesPromise = fetch('/data/wisdom-data.json')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load wisdom entries');
        return res.json() as Promise<WisdomEntryRaw[]>;
      })
      .then((list) => {
        wisdomEntriesCache = Array.isArray(list) ? list : [];
        return wisdomEntriesCache;
      })
      .catch((err) => {
        wisdomEntriesPromise = null;
        throw err;
      });
  }
  return wisdomEntriesPromise;
}

export function getLocalizedScholar(
  scholar: WisdomScholarRaw,
  lang: AppLanguage
): LocalizedScholar {
  return {
    id: scholar.id,
    years: scholar.years,
    accent: scholar.accent,
    name: pickLocalized(scholar.name, lang),
    title: pickLocalized(scholar.title, lang),
    place: pickLocalized(scholar.place, lang),
    masterwork: pickLocalized(scholar.masterwork, lang),
    bio: pickLocalized(scholar.bio, lang),
  };
}

export function getLocalizedWisdomEntry(
  entry: WisdomEntryRaw,
  lang: AppLanguage
): LocalizedWisdomEntry {
  return {
    id: entry.id,
    scholarId: entry.scholarId,
    topic: entry.topic,
    isVerse: Boolean(entry.isVerse),
    work: pickLocalized(entry.work, lang),
    heading: pickLocalized(entry.heading, lang),
    original: entry.original,
    excerpt: pickLocalized(entry.excerpt, lang),
    sharh: pickLocalized(entry.sharh, lang),
  };
}

export function getDailyWisdomEntryFromList(
  entries: WisdomEntryRaw[],
  date: Date = new Date()
): WisdomEntryRaw | null {
  if (!entries.length) return null;
  const startOfYear = new Date(date.getFullYear(), 0, 0).getTime();
  const dayOfYear = Math.floor((date.getTime() - startOfYear) / 86_400_000);
  const idx = ((dayOfYear + date.getFullYear()) % entries.length + entries.length) % entries.length;
  return entries[idx] || null;
}
