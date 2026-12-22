// Sentences for the typing test, in ten widely used languages.
// Latin and Cyrillic texts join with spaces; Chinese and Japanese join without them.

export interface Language {
  id: string;
  /** Name in the language itself. */
  name: string;
  /** Name in English, for the hint line. */
  english: string;
  code: string;
  /** No spaces between sentences, and speed counted in characters. */
  cjk?: boolean;
  /** Shown when the language needs a system keyboard layout or input method. */
  needs?: string;
  sentences: string[];
}

export const LANGUAGES: Language[] = [
  {
    id: "en", name: "English", english: "English", code: "EN",
    sentences: [
      "The quick brown fox jumps over the lazy dog near the quiet river.",
      "Good habits are built one small step at a time.",
      "A warm cup of coffee makes every morning feel a little brighter.",
      "She typed the final line and leaned back with a satisfied smile.",
      "Music, books and long walks are the best ways to clear the mind.",
      "Every great journey begins with a single brave decision.",
      "The city lights flickered as the evening rain began to fall.",
      "Practice makes progress, and progress builds confidence.",
    ],
  },
  {
    id: "vi", name: "Tiếng Việt", english: "Vietnamese", code: "VI",
    needs: "Use Telex or VNI on your system to type Vietnamese accents.",
    sentences: [
      "Bàn phím này sáng lên theo từng nhịp gõ của bạn.",
      "Mỗi ngày học thêm một điều mới là một ngày ý nghĩa.",
      "Cơn mưa chiều nay làm cả thành phố trở nên dịu mát hơn.",
      "Tôi thích uống một ly cà phê sữa đá vào buổi sáng.",
      "Kiên nhẫn và luyện tập đều đặn sẽ giúp bạn gõ nhanh hơn.",
      "Những con đường nhỏ ở Hà Nội luôn mang một vẻ đẹp rất riêng.",
      "Hãy mỉm cười, vì hôm nay là một ngày tuyệt vời.",
      "Gia đình là nơi ta luôn muốn trở về sau những ngày mệt mỏi.",
    ],
  },
  {
    id: "es", name: "Español", english: "Spanish", code: "ES",
    sentences: [
      "El rápido zorro marrón salta sobre el perro perezoso.",
      "Cada día es una nueva oportunidad para aprender algo.",
      "Me gusta caminar por la playa cuando sale el sol.",
      "La música tiene el poder de cambiar nuestro estado de ánimo.",
      "Escribir con calma ayuda a cometer menos errores.",
      "Mañana iremos al mercado a comprar fruta fresca.",
      "Los buenos amigos están contigo en los momentos difíciles.",
      "La práctica constante es el secreto del progreso.",
    ],
  },
  {
    id: "fr", name: "Français", english: "French", code: "FR",
    sentences: [
      "Le vif renard brun saute par-dessus le chien paresseux.",
      "Chaque matin, je prends un café en regardant la ville se réveiller.",
      "La patience et la pratique mènent toujours au progrès.",
      "Nous avons marché le long de la Seine jusqu'au coucher du soleil.",
      "Un bon livre est un voyage que l'on peut faire sans bouger.",
      "Il fait beau aujourd'hui, alors profitons-en pour sortir.",
      "Écrire vite, c'est bien ; écrire juste, c'est mieux.",
      "Les petites victoires construisent les grandes réussites.",
    ],
  },
  {
    id: "de", name: "Deutsch", english: "German", code: "DE",
    sentences: [
      "Der schnelle braune Fuchs springt über den faulen Hund.",
      "Jeden Morgen trinke ich eine Tasse Kaffee am Fenster.",
      "Übung macht den Meister, auch beim Tippen.",
      "Wir wandern am Wochenende gern durch den grünen Wald.",
      "Ein gutes Buch kann einen ganzen Abend verzaubern.",
      "Die Straßen der Stadt glänzen nach dem Regen.",
      "Geduld ist der Schlüssel zu jedem großen Erfolg.",
      "Heute lernen wir etwas Neues über die Welt.",
    ],
  },
  {
    id: "pt", name: "Português", english: "Portuguese", code: "PT",
    sentences: [
      "A rápida raposa marrom pula sobre o cão preguiçoso.",
      "Cada dia é uma nova chance de aprender algo diferente.",
      "Gosto de caminhar na praia quando o sol está nascendo.",
      "A música tem o poder de mudar o nosso humor.",
      "Digitar com calma ajuda a cometer menos erros.",
      "Amanhã vamos à feira comprar frutas frescas.",
      "Os verdadeiros amigos estão ao nosso lado nos momentos difíceis.",
      "A prática constante é o segredo do progresso.",
    ],
  },
  {
    id: "it", name: "Italiano", english: "Italian", code: "IT",
    sentences: [
      "La volpe marrone salta veloce sopra il cane pigro.",
      "Ogni mattina bevo un caffè guardando la città che si sveglia.",
      "La pazienza e la pratica portano sempre al successo.",
      "Abbiamo passeggiato lungo il fiume fino al tramonto.",
      "Un buon libro è un viaggio che si fa senza muoversi.",
      "Oggi è una bella giornata per uscire con gli amici.",
      "Scrivere con calma aiuta a fare meno errori.",
      "Le piccole vittorie costruiscono i grandi risultati.",
    ],
  },
  {
    id: "ru", name: "Русский", english: "Russian", code: "RU",
    needs: "Switch your system keyboard to Russian to type Cyrillic.",
    sentences: [
      "Съешь же ещё этих мягких французских булок да выпей чаю.",
      "Каждое утро я пью кофе и смотрю, как просыпается город.",
      "Терпение и труд всё перетрут.",
      "Мы гуляли по парку до самого заката.",
      "Хорошая книга — это путешествие без чемодана.",
      "Сегодня отличный день, чтобы узнать что-то новое.",
      "Печатать быстро приятно, а печатать точно ещё лучше.",
      "Маленькие победы ведут к большим успехам.",
    ],
  },
  {
    id: "ja", name: "日本語", english: "Japanese", code: "JA", cjk: true,
    needs: "Turn on the Japanese input method on your system.",
    sentences: [
      "今日はとても良い天気ですね。",
      "毎朝コーヒーを飲みながら本を読みます。",
      "練習を続ければ、必ず上手になります。",
      "週末は友達と公園を散歩しました。",
      "新しいことを学ぶのはとても楽しいです。",
      "雨の日は家で音楽を聴くのが好きです。",
      "小さな努力が大きな成果につながります。",
      "このキーボードはとても打ちやすいです。",
    ],
  },
  {
    id: "zh", name: "中文", english: "Chinese", code: "ZH", cjk: true,
    needs: "Turn on a Chinese (Pinyin) input method on your system.",
    sentences: [
      "今天的天气非常好。",
      "我每天早上一边喝咖啡一边看书。",
      "只要坚持练习，就一定会进步。",
      "周末我和朋友去公园散步。",
      "学习新知识是一件快乐的事情。",
      "下雨天我喜欢在家听音乐。",
      "小小的努力会带来大大的收获。",
      "这个键盘打起字来非常舒服。",
    ],
  },
];

export const LANG_INDEX: Record<string, Language> = Object.fromEntries(LANGUAGES.map((l) => [l.id, l]));

export const DURATIONS: [number, string][] = [[15, "15s"], [30, "30s"], [60, "60s"]];

/** Enough shuffled sentences to outlast a fast typist for the given time. */
export function buildText(langId: string, seconds: number): string {
  const lang = LANG_INDEX[langId] || LANGUAGES[0];
  const target = lang.cjk ? seconds * 3 : seconds * 9;
  const out: string[] = [];
  let pool: string[] = [];
  let len = 0;
  while (len < target) {
    if (!pool.length) pool = [...lang.sentences].sort(() => Math.random() - 0.5);
    const s = pool.pop()!;
    out.push(s);
    len += s.length + (lang.cjk ? 0 : 1);
  }
  return out.join(lang.cjk ? "" : " ").normalize("NFC");
}
