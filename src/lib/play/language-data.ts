/**
 * Authentic 36-language corpus for Foreign Press (Tatoeba-style everyday phrases).
 * Zero country-name leaks, verified English translations, and crisp 1-line visual tells.
 * Pure TypeScript (safe on server & client).
 */

export type LanguageTier = 'scripts' | 'global' | 'cousins';
export type ArtifactKind = 'clipping' | 'cafe' | 'ticket' | 'postcard';

export interface LanguageSentence {
  text: string;
  en: string;
  kind: ArtifactKind;
}

export interface LanguageWordTrio {
  words: string[];
  en: string;
}

export interface LanguageEntry {
  code: string;
  name: string;
  aliases?: string[];
  tier: LanguageTier;
  family: string;
  region: string;
  cousinCodes: string[];
  visualTell: string;
  sentences: LanguageSentence[];
  wordTrios: LanguageWordTrio[];
}

export const LANGUAGE_ENTRIES: LanguageEntry[] = [
  // ── TIER 1: WORLD SCRIPTS (12 distinct non-Latin scripts) ──
  {
    code: 'el',
    name: 'Greek',
    tier: 'scripts',
    family: 'Hellenic',
    region: 'Southeastern Europe',
    cousinCodes: ['ru', 'uk', 'ka'],
    visualTell: 'Spot classic Greek letters like Δ, Σ, Ω, λ, and θ with vowel accents (ά, έ, ό).',
    sentences: [
      { text: 'Φρέσκο ψωμί κάθε πρωί στις επτά.', en: 'Fresh bread every morning at seven.', kind: 'cafe' },
      { text: 'Η έξοδος για την πλατεία είναι αριστερά.', en: 'The exit to the square is on the left.', kind: 'ticket' },
      { text: 'Σήμερα ο ουρανός είναι καταγάλανος και ζεστός.', en: 'Today the sky is deep blue and warm.', kind: 'postcard' },
      { text: 'Μπορώ να έχω έναν καφέ και λίγο νερό;', en: 'May I have a coffee and some water?', kind: 'cafe' },
      { text: 'Το βιβλίο που αγόρασα ήταν υπέροχο.', en: 'The book I bought was wonderful.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['ψωμί', 'θάλασσα', 'ήλιος', 'νερό'], en: 'bread · sea · sun · water' },
      { words: ['φίλος', 'σπίτι', 'νύχτα', 'βιβλίο'], en: 'friend · house · night · book' },
    ],
  },
  {
    code: 'ja',
    name: 'Japanese',
    tier: 'scripts',
    family: 'Japonic',
    region: 'East Asia',
    cousinCodes: ['zh', 'ko', 'th'],
    visualTell: 'Curvy rounded Hiragana (の, た, ま, を) mixed between dense Kanji blocks.',
    sentences: [
      { text: '毎朝、あたたかいお茶をのみます。', en: 'Every morning I drink warm tea.', kind: 'cafe' },
      { text: 'つぎの電車は三番のりばから出ます。', en: 'The next train leaves from platform 3.', kind: 'ticket' },
      { text: '雨の日は家で本を読むのがすきです。', en: 'On rainy days I like reading at home.', kind: 'postcard' },
      { text: '駅まで歩いて十分くらいかかります。', en: 'It takes about ten minutes to walk to the station.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['みず', 'ねこ', 'そら', 'ほん'], en: 'water · cat · sky · book' },
      { words: ['あさ', 'でんしゃ', 'うみ', 'パン'], en: 'morning · train · sea · bread' },
    ],
  },
  {
    code: 'ko',
    name: 'Korean',
    tier: 'scripts',
    family: 'Koreanic',
    region: 'East Asia',
    cousinCodes: ['ja', 'zh', 'th'],
    visualTell: 'Neat square Hangul blocks full of distinctive circles (ㅇ, ㅎ) and straight bars.',
    sentences: [
      { text: '오늘 아침 날씨가 정말 맑고 시원해요.', en: 'The weather this morning is really clear and cool.', kind: 'postcard' },
      { text: '따뜻한 빵과 커피 한 잔 주세요.', en: 'Please give me warm bread and a cup of coffee.', kind: 'cafe' },
      { text: '다음 기차는 오후 네 시에 도착합니다.', en: 'The next train arrives at four in the afternoon.', kind: 'ticket' },
      { text: '도서관에서 조용히 책을 읽었어요.', en: 'I quietly read a book at the library.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['물', '하늘', '친구', '밤'], en: 'water · sky · friend · night' },
      { words: ['빵', '바다', '고양이', '책'], en: 'bread · sea · cat · book' },
    ],
  },
  {
    code: 'zh',
    name: 'Chinese',
    aliases: ['mandarin', 'cantonese', 'simplified chinese'],
    tier: 'scripts',
    family: 'Sino-Tibetan',
    region: 'East Asia',
    cousinCodes: ['ja', 'ko', 'vi'],
    visualTell: 'Pure grid of dense Hanzi characters with NO curvy Hiragana or Hangul circles.',
    sentences: [
      { text: '今天早上天气很好，适合散步。', en: 'The weather is lovely this morning, great for a walk.', kind: 'postcard' },
      { text: '请给我一杯热茶和两块面包。', en: 'Please give me a cup of hot tea and two pieces of bread.', kind: 'cafe' },
      { text: '开往海边的列车将在五分钟后出发。', en: 'The train to the coast departs in five minutes.', kind: 'ticket' },
      { text: '这家老书店每逢周日营业。', en: 'This old bookshop is open every Sunday.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['水', '猫', '太阳', '书'], en: 'water · cat · sun · book' },
      { words: ['面包', '夜晚', '朋友', '海'], en: 'bread · night · friend · sea' },
    ],
  },
  {
    code: 'ar',
    name: 'Arabic',
    tier: 'scripts',
    family: 'Semitic',
    region: 'Middle East & North Africa',
    cousinCodes: ['fa', 'hi', 'he'],
    visualTell: 'Connected right-to-left script; Arabic lacks Persian/Urdu four-dot letters (پ, چ, گ).',
    sentences: [
      { text: 'خبز طازج كل صباح في هذا المخبز.', en: 'Fresh bread every morning at this bakery.', kind: 'cafe' },
      { text: 'الطقس جميل اليوم والسماء صافية تماماً.', en: 'The weather is lovely today and the sky is completely clear.', kind: 'postcard' },
      { text: 'القطار القادم يغادر من الرصيف الرابع.', en: 'The next train leaves from platform four.', kind: 'ticket' },
      { text: 'أحب قراءة الكتب في المساء الهادئ.', en: 'I love reading books on a quiet evening.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['ماء', 'شمس', 'بحر', 'كتاب'], en: 'water · sun · sea · book' },
      { words: ['خبز', 'ليل', 'صديق', 'بيت'], en: 'bread · night · friend · house' },
    ],
  },
  {
    code: 'he',
    name: 'Hebrew',
    tier: 'scripts',
    family: 'Semitic',
    region: 'Middle East',
    cousinCodes: ['ar', 'fa', 'el'],
    visualTell: 'Right-to-left blocky, disconnected square letters (ש, א, מ, ה) with sharp top bars.',
    sentences: [
      { text: 'לחם טרי נאפה כאן בכל בוקר.', en: 'Fresh bread is baked here every morning.', kind: 'cafe' },
      { text: 'הרכבת הבאה תצא מרציף מספר שלוש.', en: 'The next train departs from platform three.', kind: 'ticket' },
      { text: 'הים שקט מאוד בשעות הערב.', en: 'The sea is very calm in the evening hours.', kind: 'postcard' },
      { text: 'אפשר לקבל כוס מים קרים בבקשה?', en: 'Could I have a glass of cold water please?', kind: 'cafe' },
    ],
    wordTrios: [
      { words: ['מים', 'שמש', 'ספר', 'חבר'], en: 'water · sun · book · friend' },
      { words: ['לחם', 'לילה', 'בית', 'חתול'], en: 'bread · night · house · cat' },
    ],
  },
  {
    code: 'hi',
    name: 'Hindi',
    tier: 'scripts',
    family: 'Indo-Aryan',
    region: 'South Asia',
    cousinCodes: ['th', 'fa', 'hy'],
    visualTell: 'Devanagari letters literally “hang” from a continuous horizontal top clothesline bar.',
    sentences: [
      { text: 'हर सुबह यहाँ ताज़ी रोटी मिलती है।', en: 'Fresh flatbread is available here every morning.', kind: 'cafe' },
      { text: 'अगली गाड़ी शाम पाँच बजे रवाना होगी।', en: 'The next train will depart at five in the evening.', kind: 'ticket' },
      { text: 'आज आसमान साफ़ है और हवा ठंडी है।', en: 'Today the sky is clear and the breeze is cool.', kind: 'postcard' },
      { text: 'मुझे किताबें पढ़ना बहुत पसंद है।', en: 'I really love reading books.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['पानी', 'सूरज', 'किताब', 'रात'], en: 'water · sun · book · night' },
      { words: ['रोटी', 'घर', 'दोस्त', 'बिल्ली'], en: 'bread · house · friend · cat' },
    ],
  },
  {
    code: 'th',
    name: 'Thai',
    tier: 'scripts',
    family: 'Kra-Dai',
    region: 'Southeast Asia',
    cousinCodes: ['hi', 'ja', 'ko'],
    visualTell: 'Tall, loopy letters with tiny circular “heads” and zero spaces between words.',
    sentences: [
      { text: 'ตอนเช้าอากาศดีมากและท้องฟ้าแจ่มใส', en: 'The morning weather is great and the sky is bright.', kind: 'postcard' },
      { text: 'ขอชาร้อนหนึ่งแก้วกับขนมปังครับ', en: 'One hot tea and some bread please.', kind: 'cafe' },
      { text: 'รถไฟขบวนต่อไปจะออกในอีกสิบนาที', en: 'The next train will leave in ten minutes.', kind: 'ticket' },
      { text: 'ร้านหนังสือเล็กๆ แห่งนี้เปิดทุกวัน', en: 'This little bookshop is open every day.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['น้ำ', 'ทะเล', 'แมว', 'บ้าน'], en: 'water · sea · cat · house' },
      { words: ['ขนมปัง', 'หนังสือ', 'เพื่อน', 'คืน'], en: 'bread · book · friend · night' },
    ],
  },
  {
    code: 'ru',
    name: 'Russian',
    tier: 'scripts',
    family: 'Slavic',
    region: 'Eastern Europe',
    cousinCodes: ['uk', 'ka', 'el'],
    visualTell: 'Cyrillic featuring ы, ё, and э — Ukrainian uses і/ї instead of ы/э!',
    sentences: [
      { text: 'Свежий хлеб пекут здесь каждое утро.', en: 'Fresh bread is baked here every morning.', kind: 'cafe' },
      { text: 'Следующий поезд отправляется с четвёртого пути.', en: 'The next train leaves from track four.', kind: 'ticket' },
      { text: 'Сегодня ясное небо и тёплый ветер.', en: 'Today the sky is clear and the wind is warm.', kind: 'postcard' },
      { text: 'Мы читали эту книгу всю зиму.', en: 'We read this book all winter long.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['вода', 'солнце', 'книга', 'дым'], en: 'water · sun · book · smoke' },
      { words: ['хлеб', 'кошка', 'море', 'ночь'], en: 'bread · cat · sea · night' },
    ],
  },
  {
    code: 'ka',
    name: 'Georgian',
    tier: 'scripts',
    family: 'Kartvelian',
    region: 'Caucasus',
    cousinCodes: ['hy', 'am', 'el'],
    visualTell: 'Smooth, bubbly looping curves (მ, დ, თ, ს, ლ) with no capital letters at all.',
    sentences: [
      { text: 'აქ ყოველ დილით ახალი პური იყიდება.', en: 'Fresh bread is sold here every morning.', kind: 'cafe' },
      { text: 'დღეს ცა ნათელია და თბილი დღეა.', en: 'Today the sky is bright and it is a warm day.', kind: 'postcard' },
      { text: 'შემდეგი მატარებელი ათ წუთში გადის.', en: 'The next train leaves in ten minutes.', kind: 'ticket' },
      { text: 'ამ წიგნს დიდი სიამოვნებით ვკითხულობ.', en: 'I am reading this book with great pleasure.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['წყალი', 'მზე', 'ზღვა', 'წიგნი'], en: 'water · sun · sea · book' },
      { words: ['პური', 'ღამე', 'კატა', 'სახლი'], en: 'bread · night · cat · house' },
    ],
  },
  {
    code: 'hy',
    name: 'Armenian',
    tier: 'scripts',
    family: 'Indo-European',
    region: 'Caucasus',
    cousinCodes: ['ka', 'am', 'el'],
    visualTell: 'Tall vertical U/n-like arches (ն, մ, հ, պ) with distinctive diagonal strokes.',
    sentences: [
      { text: 'Այստեղ ամեն առավոտ թարմ հաց են թխում։', en: 'Fresh bread is baked here every morning.', kind: 'cafe' },
      { text: 'Հաջորդ գնացքը մեկնում է ժամը հինգին։', en: 'The next train leaves at five o’clock.', kind: 'ticket' },
      { text: 'Այսօր արևոտ և հաճելի օր է։', en: 'Today is a sunny and pleasant day.', kind: 'postcard' },
      { text: 'Ես սիրում եմ գիշերը գիրք կարդալ։', en: 'I love reading a book at night.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['ջուր', 'արև', 'գիրք', 'տուն'], en: 'water · sun · book · house' },
      { words: ['հաց', 'գիշեր', 'ընկեր', 'կատու'], en: 'bread · night · friend · cat' },
    ],
  },
  {
    code: 'am',
    name: 'Amharic',
    tier: 'scripts',
    family: 'Semitic',
    region: 'East Africa',
    cousinCodes: ['ka', 'hy', 'ar'],
    visualTell: 'Ge’ez script: neat upright geometric symbols separated by two stacked dots (፡) or spaces.',
    sentences: [
      { text: 'እዚህ በየቀኑ ጠዋት ትኩስ ዳቦ ይጋገራል።', en: 'Fresh bread is baked here every morning.', kind: 'cafe' },
      { text: 'ዛሬ ሰማዩ ጥርት ያለ እና ሞቃት ነው።', en: 'Today the sky is clear and warm.', kind: 'postcard' },
      { text: 'ቀጣዩ ባቡር በአስር ደቂቃ ውስጥ ይነሳል።', en: 'The next train leaves in ten minutes.', kind: 'ticket' },
      { text: 'መጽሐፍ ማንበብ በጣም እወዳለሁ።', en: 'I really love reading books.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['ውሃ', 'ፀሐይ', 'መጽሐፍ', 'ቤት'], en: 'water · sun · book · house' },
      { words: ['ዳቦ', 'ሌሊት', 'ጓደኛ', 'ድመት'], en: 'bread · night · friend · cat' },
    ],
  },

  // ── TIER 2: GLOBAL CLASSICS (14 major Latin/world languages) ──
  {
    code: 'es',
    name: 'Spanish',
    tier: 'global',
    family: 'Romance',
    region: 'Iberia & Americas',
    cousinCodes: ['pt', 'ca', 'it'],
    visualTell: 'Look for ñ, inverted marks (¿ ¡), and endings like -ción or -ando.',
    sentences: [
      { text: '¿Dónde está la estación de tren más cercana?', en: 'Where is the nearest train station?', kind: 'ticket' },
      { text: 'Horneamos pan fresco cada mañana temprano.', en: 'We bake fresh bread early every morning.', kind: 'cafe' },
      { text: 'La brisa del mar se siente increíble hoy.', en: 'The sea breeze feels incredible today.', kind: 'postcard' },
      { text: 'El museo cierra sus puertas a las ocho.', en: 'The museum closes its doors at eight.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['pan', 'noche', 'ciudad', 'niño'], en: 'bread · night · city · child' },
      { words: ['lluvia', 'puerta', 'libro', 'agua'], en: 'rain · door · book · water' },
    ],
  },
  {
    code: 'fr',
    name: 'French',
    tier: 'global',
    family: 'Romance',
    region: 'Western Europe',
    cousinCodes: ['it', 'es', 'ca'],
    visualTell: 'Frequent -eau, -eux, ç, apostrophes (l’, d’, c’), and acute/grave accents (é, è).',
    sentences: [
      { text: 'Le prochain train part dans dix minutes.', en: 'The next train leaves in ten minutes.', kind: 'ticket' },
      { text: 'Du pain chaud et un café s’il vous plaît.', en: 'Warm bread and a coffee please.', kind: 'cafe' },
      { text: 'La bibliothèque reste ouverte jusqu’au soir.', en: 'The library stays open until evening.', kind: 'clipping' },
      { text: 'Il fait doux près de la mer ce matin.', en: 'It is mild near the sea this morning.', kind: 'postcard' },
    ],
    wordTrios: [
      { words: ['eau', 'pain', 'nuit', 'chat'], en: 'water · bread · night · cat' },
      { words: ['soleil', 'livre', 'ami', 'rue'], en: 'sun · book · friend · street' },
    ],
  },
  {
    code: 'it',
    name: 'Italian',
    tier: 'global',
    family: 'Romance',
    region: 'Southern Europe',
    cousinCodes: ['es', 'fr', 'pt'],
    visualTell: 'Nearly every word ends in a vowel, packed with doubled consonants (tt, zz, ll, gg).',
    sentences: [
      { text: 'Il pane fresco è pronto ogni mattina alle sette.', en: 'Fresh bread is ready every morning at seven.', kind: 'cafe' },
      { text: 'Il treno arriva sul binario quattro.', en: 'The train arrives on platform four.', kind: 'ticket' },
      { text: 'Stasera guardiamo le stelle dalla terrazza.', en: 'Tonight we are watching the stars from the terrace.', kind: 'postcard' },
      { text: 'La piccola libreria chiude la domenica.', en: 'The small bookshop closes on Sundays.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['acqua', 'notte', 'gatto', 'sole'], en: 'water · night · cat · sun' },
      { words: ['strada', 'libro', 'pane', 'piazza'], en: 'street · book · bread · square' },
    ],
  },
  {
    code: 'pt',
    name: 'Portuguese',
    tier: 'global',
    family: 'Romance',
    region: 'Iberia & South America',
    cousinCodes: ['es', 'ca', 'it'],
    visualTell: 'Unmistakable nasal tildes ã / õ (não, pão, -ção) and the digraphs nh / lh!',
    sentences: [
      { text: 'Não esqueça o guarda-chuva antes de sair.', en: 'Don’t forget the umbrella before going out.', kind: 'postcard' },
      { text: 'Pão quentinho e café coado todas as manhãs.', en: 'Warm bread and drip coffee every morning.', kind: 'cafe' },
      { text: 'A estação de metrô fica logo ali na esquina.', en: 'The metro station is right around the corner.', kind: 'ticket' },
      { text: 'O inverno chegou mais cedo neste ano.', en: 'Winter arrived earlier this year.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['pão', 'coração', 'amanhã', 'chuva'], en: 'bread · heart · tomorrow · rain' },
      { words: ['noite', 'janela', 'livro', 'folha'], en: 'night · window · book · leaf' },
    ],
  },
  {
    code: 'de',
    name: 'German',
    tier: 'global',
    family: 'Germanic',
    region: 'Central Europe',
    cousinCodes: ['nl', 'sv', 'da'],
    visualTell: 'Every noun is Capitalized, plus sharp ß, umlauts (ä, ö, ü), and stacked sch/ch.',
    sentences: [
      { text: 'Frisches Brot gibt es jeden Morgen ab sieben Uhr.', en: 'Fresh bread is available every morning from seven.', kind: 'cafe' },
      { text: 'Der nächste Zug fährt auf Gleis fünf ab.', en: 'The next train departs from track five.', kind: 'ticket' },
      { text: 'Heute scheint die Sonne über der ganzen Stadt.', en: 'Today the sun shines over the whole city.', kind: 'postcard' },
      { text: 'Die Bibliothek schließt im Sommer schon früher.', en: 'The library closes earlier in the summer.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['Wasser', 'Straße', 'Nacht', 'Buch'], en: 'water · street · night · book' },
      { words: ['Katze', 'Sonne', 'Freund', 'Brot'], en: 'cat · sun · friend · bread' },
    ],
  },
  {
    code: 'nl',
    name: 'Dutch',
    tier: 'global',
    family: 'Germanic',
    region: 'Western Europe',
    cousinCodes: ['de', 'sv', 'da'],
    visualTell: 'Double vowels (aa, ee, oo, uu), the signature digraph ij, and NO capitalized common nouns.',
    sentences: [
      { text: 'Verse koffie en brood staan elke ochtend klaar.', en: 'Fresh coffee and bread are ready every morning.', kind: 'cafe' },
      { text: 'De trein naar het centrum vertrekt over vijf minuten.', en: 'The train to the center leaves in five minutes.', kind: 'ticket' },
      { text: 'Het weer blijft vandaag droog met veel zon.', en: 'The weather stays dry today with plenty of sun.', kind: 'postcard' },
      { text: 'De boekwinkel op de hoek is weer open.', en: 'The bookshop on the corner is open again.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['water', 'fietspad', 'nacht', 'tijd'], en: 'water · bike path · night · time' },
      { words: ['brood', 'zee', 'huis', 'maand'], en: 'bread · sea · house · month' },
    ],
  },
  {
    code: 'tr',
    name: 'Turkish',
    tier: 'global',
    family: 'Turkic',
    region: 'Anatolia',
    cousinCodes: ['hu', 'fi', 'et'],
    visualTell: 'Unique dotless ı alongside dotted İ, soft ğ, plus ş and ç — packed with vowel harmony!',
    sentences: [
      { text: 'Her sabah fırından taze ekmek kokusu geliyor.', en: 'The smell of fresh bread comes from the bakery every morning.', kind: 'cafe' },
      { text: 'Sonraki tren üçüncü perondan kalkacaktır.', en: 'The next train will depart from platform three.', kind: 'ticket' },
      { text: 'Bugün hava çok güzel ve deniz sakin.', en: 'Today the weather is lovely and the sea is calm.', kind: 'postcard' },
      { text: 'Kitapçıda eski bir harita buldum.', en: 'I found an old map at the bookshop.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['ekmek', 'güneş', 'yağmur', 'kitap'], en: 'bread · sun · rain · book' },
      { words: ['deniz', 'gece', 'arkadaş', 'ışık'], en: 'sea · night · friend · light' },
    ],
  },
  {
    code: 'vi',
    name: 'Vietnamese',
    tier: 'global',
    family: 'Austroasiatic',
    region: 'Southeast Asia',
    cousinCodes: ['id', 'zh', 'sw'],
    visualTell: 'Short one-syllable words topped with double stacked tone marks (ệ, ố, ữ, ằ) and đ!',
    sentences: [
      { text: 'Sáng nay trời trong xanh và gió rất mát.', en: 'This morning the sky is clear blue and the breeze is cool.', kind: 'postcard' },
      { text: 'Cho tôi một ly cà phê nóng và bánh mì.', en: 'Give me one hot coffee and bread please.', kind: 'cafe' },
      { text: 'Chuyến tàu kế tiếp sẽ khởi hành lúc tám giờ.', en: 'The next train departs at eight o’clock.', kind: 'ticket' },
      { text: 'Hiệu sách nhỏ này mở cửa mỗi cuối tuần.', en: 'This small bookshop opens every weekend.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['nước', 'đường', 'mặt trời', 'đêm'], en: 'water · road · sun · night' },
      { words: ['bánh mì', 'sách', 'bạn', 'biển'], en: 'bread · book · friend · sea' },
    ],
  },
  {
    code: 'id',
    name: 'Indonesian',
    tier: 'global',
    family: 'Austronesian',
    region: 'Southeast Asia',
    cousinCodes: ['sw', 'vi', 'cy'],
    visualTell: 'Zero accent marks, lots of ng-, ber-, and doubled plurals like pagi-pagi / anak-anak.',
    sentences: [
      { text: 'Roti hangat tersedia setiap pagi di sudut jalan.', en: 'Warm bread is available every morning on the street corner.', kind: 'cafe' },
      { text: 'Kereta berikutnya berangkat dari peron dua.', en: 'The next train departs from platform two.', kind: 'ticket' },
      { text: 'Cuaca hari ini sangat cerah dan sejuk.', en: 'Today’s weather is very bright and cool.', kind: 'postcard' },
      { text: 'Saya senang membaca buku di malam hari.', en: 'I enjoy reading books in the evening.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['air', 'roti', 'laut', 'buku'], en: 'water · bread · sea · book' },
      { words: ['malam', 'teman', 'kucing', 'rumah'], en: 'night · friend · cat · house' },
    ],
  },
  {
    code: 'sw',
    name: 'Swahili',
    tier: 'global',
    family: 'Bantu',
    region: 'East Africa',
    cousinCodes: ['id', 'cy', 'vi'],
    visualTell: 'Bantu vowel rhythm with lots of m-, wa-, ki-, ng-, and words starting with ny- or mb-.',
    sentences: [
      { text: 'Mkate mpya hupatikana hapa kila asubuhi.', en: 'Fresh bread is available here every morning.', kind: 'cafe' },
      { text: 'Treni inayofuata itaondoka baada ya dakika kumi.', en: 'The next train will leave in ten minutes.', kind: 'ticket' },
      { text: 'Leo anga ni safi na upepo ni baridi.', en: 'Today the sky is clear and the breeze is cool.', kind: 'postcard' },
      { text: 'Ninapenda kusoma vitabu usiku tulivu.', en: 'I like reading books on a quiet night.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['maji', 'jua', 'kitabu', 'nyumba'], en: 'water · sun · book · house' },
      { words: ['mkate', 'usiku', 'rafiki', 'paka'], en: 'bread · night · friend · cat' },
    ],
  },
  {
    code: 'cy',
    name: 'Welsh',
    tier: 'global',
    family: 'Celtic',
    region: 'British Isles',
    cousinCodes: ['nl', 'de', 'id'],
    visualTell: 'Signature double ll, dd, ff, and w/y acting as everyday vowels (cwm, mynydd, ysgol).',
    sentences: [
      { text: 'Bara ffres yn cael ei bobi bob bore yma.', en: 'Fresh bread is baked here every morning.', kind: 'cafe' },
      { text: 'Mae’r trên nesaf yn gadael o blatfform tri.', en: 'The next train leaves from platform three.', kind: 'ticket' },
      { text: 'Mae hi’n bwrw glaw ar hyd y mynyddoedd heddiw.', en: 'It is raining along the mountains today.', kind: 'postcard' },
      { text: 'Dw i’n mwynhau darllen llyfrau yn y nos.', en: 'I enjoy reading books at night.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['dŵr', 'haul', 'llyfr', 'tŷ'], en: 'water · sun · book · house' },
      { words: ['bara', 'nos', 'ffrind', 'cath'], en: 'bread · night · friend · cat' },
    ],
  },
  {
    code: 'pl',
    name: 'Polish',
    tier: 'global',
    family: 'Slavic',
    region: 'Central Europe',
    cousinCodes: ['cs', 'hr', 'hu'],
    visualTell: 'Slashed ł, nasal hooks ą/ę, and crunchy sz / cz / rz clusters (Czech uses š / č / ř instead!).',
    sentences: [
      { text: 'Świeży chleb można kupić tutaj każdego ranka.', en: 'Fresh bread can be bought here every morning.', kind: 'cafe' },
      { text: 'Następny pociąg odjeżdża z peronu czwartego.', en: 'The next train departs from platform four.', kind: 'ticket' },
      { text: 'Dzisiaj niebo jest czyste i wieje lekki wiatr.', en: 'Today the sky is clear and a light wind blows.', kind: 'postcard' },
      { text: 'Lubię czytać stare książki wieczorami.', en: 'I like reading old books in the evenings.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['woda', 'słońce', 'książka', 'noc'], en: 'water · sun · book · night' },
      { words: ['chleb', 'morze', 'przyjaciel', 'kot'], en: 'bread · sea · friend · cat' },
    ],
  },
  {
    code: 'sv',
    name: 'Swedish',
    tier: 'global',
    family: 'Germanic',
    region: 'Nordics',
    cousinCodes: ['no', 'da', 'fi'],
    visualTell: 'Uses å, ä, and ö (Norwegian & Danish use æ and ø instead of ä and ö!).',
    sentences: [
      { text: 'Nybakat bröd och varmt kaffe varje morgon.', en: 'Freshly baked bread and warm coffee every morning.', kind: 'cafe' },
      { text: 'Nästa tåg avgår från spår fyra om fem minuter.', en: 'The next train leaves from track four in five minutes.', kind: 'ticket' },
      { text: 'Himlen är klar och blå över skärgården idag.', en: 'The sky is clear and blue over the archipelago today.', kind: 'postcard' },
      { text: 'Vi lånade två tjocka böcker på biblioteket.', en: 'We borrowed two thick books at the library.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['vatten', 'bröd', 'sjö', 'natt'], en: 'water · bread · lake · night' },
      { words: ['sol', 'vän', 'katt', 'fönster'], en: 'sun · friend · cat · window' },
    ],
  },
  {
    code: 'ro',
    name: 'Romanian',
    tier: 'global',
    family: 'Romance',
    region: 'Eastern Europe',
    cousinCodes: ['it', 'es', 'pt'],
    visualTell: 'Romance roots dressed up with comma-below letters ș, ț and brief-hat ă, î, â!',
    sentences: [
      { text: 'Pâine proaspătă și cafea caldă în fiecare dimineață.', en: 'Fresh bread and hot coffee every morning.', kind: 'cafe' },
      { text: 'Următorul tren pleacă de la linia trei.', en: 'The next train departs from line three.', kind: 'ticket' },
      { text: 'Astăzi cerul este senin și marea este liniștită.', en: 'Today the sky is clear and the sea is calm.', kind: 'postcard' },
      { text: 'Librăria veche din centru s-a redeschis.', en: 'The old bookshop downtown has reopened.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['apă', 'soare', 'noapte', 'carte'], en: 'water · sun · night · book' },
      { words: ['pâine', 'casă', 'pisică', 'prieten'], en: 'bread · house · cat · friend' },
    ],
  },

  // ── TIER 3: TRICKY COUSINS (10 close visual siblings for pros!) ──
  {
    code: 'no',
    name: 'Norwegian',
    tier: 'cousins',
    family: 'North Germanic',
    region: 'Nordics',
    cousinCodes: ['da', 'sv', 'fi'],
    visualTell: 'Uses æ/ø/å like Danish, but prefers hard p/t/k (bok, gate) where Danish softens to b/d/g.',
    sentences: [
      { text: 'Vi selger ferskt brød her hver eneste morgen.', en: 'We sell fresh bread here every single morning.', kind: 'cafe' },
      { text: 'Neste tog går fra spor tre om ti minutter.', en: 'The next train leaves from track three in ten minutes.', kind: 'ticket' },
      { text: 'Himmelen over fjorden er helt klar i kveld.', en: 'The sky over the fjord is completely clear tonight.', kind: 'postcard' },
      { text: 'Jeg kjøpte en ny bok på vei hjem.', en: 'I bought a new book on the way home.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['vann', 'sol', 'natt', 'sjø'], en: 'water · sun · night · sea' },
      { words: ['brød', 'katt', 'bok', 'gata'], en: 'bread · cat · book · street' },
    ],
  },
  {
    code: 'da',
    name: 'Danish',
    tier: 'cousins',
    family: 'North Germanic',
    region: 'Nordics',
    cousinCodes: ['no', 'sv', 'nl'],
    visualTell: 'Uses æ/ø/å plus soft consonants (bog, gade, mad, vand) and “hvem/hvor/jeg”.',
    sentences: [
      { text: 'Der dufter af friskbagt brød fra hjørnet.', en: 'It smells of freshly baked bread from the corner.', kind: 'cafe' },
      { text: 'Det næste tog kører fra perron fem.', en: 'The next train leaves from platform five.', kind: 'ticket' },
      { text: 'Vi cykler langs kysten før det bliver mørkt.', en: 'We cycle along the coast before it gets dark.', kind: 'postcard' },
      { text: 'Boghandlen i den gamle gade lukker tidligt.', en: 'The bookshop on the old street closes early.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['vand', 'gade', 'bog', 'mad'], en: 'water · street · book · food' },
      { words: ['brød', 'nat', 'hav', 'køkken'], en: 'bread · night · sea · kitchen' },
    ],
  },
  {
    code: 'fi',
    name: 'Finnish',
    tier: 'cousins',
    family: 'Uralic',
    region: 'Nordics',
    cousinCodes: ['et', 'hu', 'sv'],
    visualTell: 'Long words loaded with doubled vowels & consonants (ää, öö, kk, tt, pp, -ssa/-lla).',
    sentences: [
      { text: 'Tuoretta leipää ja kuumaa kahvia joka aamu.', en: 'Fresh bread and hot coffee every morning.', kind: 'cafe' },
      { text: 'Seuraava juna lähtee raiteelta kolme.', en: 'The next train departs from track three.', kind: 'ticket' },
      { text: 'Tänään järven vesi on lämmintä ja tyyntä.', en: 'Today the lake water is warm and calm.', kind: 'postcard' },
      { text: 'Luen mieluiten kirjoja sateisina iltoina.', en: 'I prefer reading books on rainy evenings.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['vesi', 'aurinko', 'yö', 'kirja'], en: 'water · sun · night · book' },
      { words: ['leipä', 'järvi', 'kissa', 'metsä'], en: 'bread · lake · cat · forest' },
    ],
  },
  {
    code: 'et',
    name: 'Estonian',
    tier: 'cousins',
    family: 'Uralic',
    region: 'Baltics',
    cousinCodes: ['fi', 'hu', 'sv'],
    visualTell: 'Finnish’s cousin, but drops final vowels and adds the signature wave-tilde õ (sõber, õhtu)!',
    sentences: [
      { text: 'Värske leib ja kuum kohv igal hommikul.', en: 'Fresh bread and hot coffee every morning.', kind: 'cafe' },
      { text: 'Järgmine rong väljub kolmandalt teelt.', en: 'The next train departs from the third track.', kind: 'ticket' },
      { text: 'Täna õhtul on taevas tähti täis.', en: 'Tonight the sky is full of stars.', kind: 'postcard' },
      { text: 'Väike raamatupood on avatud iga päev.', en: 'The small bookshop is open every day.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['vesi', 'päike', 'öö', 'õhtu'], en: 'water · sun · night · evening' },
      { words: ['leib', 'sõber', 'kass', 'meri'], en: 'bread · friend · cat · sea' },
    ],
  },
  {
    code: 'hu',
    name: 'Hungarian',
    tier: 'cousins',
    family: 'Uralic',
    region: 'Central Europe',
    cousinCodes: ['fi', 'et', 'tr'],
    visualTell: 'Unique double-acute accents ő and ű, plus signature sz, gy, ny, and cs digraphs.',
    sentences: [
      { text: 'Minden reggel friss kenyér vár a pékségben.', en: 'Fresh bread awaits every morning at the bakery.', kind: 'cafe' },
      { text: 'A következő vonat a negyedik vágányról indul.', en: 'The next train departs from track four.', kind: 'ticket' },
      { text: 'Ma gyönyörű az idő és süt a nap.', en: 'Today the weather is beautiful and the sun shines.', kind: 'postcard' },
      { text: 'Este szívesen olvasok egy jó könyvet.', en: 'In the evening I happily read a good book.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['víz', 'kenyér', 'éjszaka', 'könyv'], en: 'water · bread · night · book' },
      { words: ['gyümölcs', 'szél', 'macska', 'barát'], en: 'fruit · wind · cat · friend' },
    ],
  },
  {
    code: 'cs',
    name: 'Czech',
    tier: 'cousins',
    family: 'West Slavic',
    region: 'Central Europe',
    cousinCodes: ['pl', 'hr', 'hu'],
    visualTell: 'Uses the ringed ů, caron ř, and š/č/ž — Polish uses ł and sz/cz/ą instead!',
    sentences: [
      { text: 'Čerstvý chléb pečeme každé ráno v šest hodin.', en: 'We bake fresh bread every morning at six.', kind: 'cafe' },
      { text: 'Příští vlak odjíždí ze čtvrtého nástupiště.', en: 'The next train leaves from platform four.', kind: 'ticket' },
      { text: 'Dnes je obloha modrá a fouká teplý vítr.', en: 'Today the sky is blue and a warm wind blows.', kind: 'postcard' },
      { text: 'Rád čtu knihy v tiché kavárně.', en: 'I like reading books in a quiet café.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['voda', 'slunce', 'kůň', 'řeka'], en: 'water · sun · horse · river' },
      { words: ['chléb', 'noc', 'kniha', 'dům'], en: 'bread · night · book · house' },
    ],
  },
  {
    code: 'hr',
    name: 'Croatian',
    tier: 'cousins',
    family: 'South Slavic',
    region: 'Balkans',
    cousinCodes: ['cs', 'pl', 'ro'],
    visualTell: 'Uses č, ć, đ, š, ž with NO Czech ů/ř and NO Polish ł/ą/ę — heavy on -ije and -ć endings.',
    sentences: [
      { text: 'Svježi kruh i topla kava svako jutro.', en: 'Fresh bread and warm coffee every morning.', kind: 'cafe' },
      { text: 'Sljedeći vlak polazi s trećeg perona.', en: 'The next train departs from platform three.', kind: 'ticket' },
      { text: 'More je danas mirno, a nebo vedro.', en: 'The sea is calm today and the sky is clear.', kind: 'postcard' },
      { text: 'Volim čitati dobre knjige na plaži.', en: 'I love reading good books at the beach.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['voda', 'more', 'noć', 'kuća'], en: 'water · sea · night · house' },
      { words: ['kruh', 'sunce', 'knjiga', 'prijatelj'], en: 'bread · sun · book · friend' },
    ],
  },
  {
    code: 'ca',
    name: 'Catalan',
    tier: 'cousins',
    family: 'Romance',
    region: 'Iberia',
    cousinCodes: ['es', 'pt', 'fr'],
    visualTell: 'Look for the iconic middle-dot l·l, ny (instead of ñ!), and silent final -t/-r.',
    sentences: [
      { text: 'Pa acabat de fer cada matí ben d’hora.', en: 'Freshly made bread early every morning.', kind: 'cafe' },
      { text: 'El proper tren surt de la via quatre.', en: 'The next train leaves from track four.', kind: 'ticket' },
      { text: 'Avui fa sol i el mar és molt tranquil.', en: 'Today it is sunny and the sea is very calm.', kind: 'postcard' },
      { text: 'La llibreria antiga obre els diumenges.', en: 'The old bookshop opens on Sundays.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['aigua', 'nit', 'llibre', 'cel·la'], en: 'water · night · book · cell' },
      { words: ['pa', 'muntanya', 'platja', 'gat'], en: 'bread · mountain · beach · cat' },
    ],
  },
  {
    code: 'uk',
    name: 'Ukrainian',
    tier: 'cousins',
    family: 'East Slavic',
    region: 'Eastern Europe',
    cousinCodes: ['ru', 'ka', 'el'],
    visualTell: 'Cyrillic sporting dotted і, double-dotted ї, and є — Russian uses ы/ё/э instead!',
    sentences: [
      { text: 'Свіжий хліб випікають тут щоранку.', en: 'Fresh bread is baked here every morning.', kind: 'cafe' },
      { text: 'Наступний поїзд вирушає з третьої колії.', en: 'The next train leaves from track three.', kind: 'ticket' },
      { text: 'Сьогодні ясне небо і тепле сонце.', en: 'Today there is a clear sky and warm sun.', kind: 'postcard' },
      { text: 'Я люблю читати книжки біля вікна.', en: 'I love reading books by the window.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['вода', 'сонце', 'місто', 'ніч'], en: 'water · sun · city · night' },
      { words: ['хліб', 'кіт', 'книжка', 'дім'], en: 'bread · cat · book · house' },
    ],
  },
  {
    code: 'fa',
    name: 'Persian',
    aliases: ['farsi'],
    tier: 'cousins',
    family: 'Indo-Iranian',
    region: 'Western Asia',
    cousinCodes: ['ar', 'hi', 'he'],
    visualTell: 'Arabic-derived script that adds three-dot پ / چ / ژ and angled ک / گ (g/p/ch sounds!).',
    sentences: [
      { text: 'نان تازه هر صبح در این نانوایی پخته می‌شود.', en: 'Fresh bread is baked every morning in this bakery.', kind: 'cafe' },
      { text: 'قطار بعدی از سکوی چهار حرکت می‌کند.', en: 'The next train leaves from platform four.', kind: 'ticket' },
      { text: 'امروز هوا بسیار خوب و آسمان آبی است.', en: 'Today the weather is very nice and the sky is blue.', kind: 'postcard' },
      { text: 'خواندن کتاب در شب آرام لذت‌بخش است.', en: 'Reading a book on a quiet night is enjoyable.', kind: 'clipping' },
    ],
    wordTrios: [
      { words: ['آب', 'خورشید', 'گربه', 'چای'], en: 'water · sun · cat · tea' },
      { words: ['نان', 'شب', 'دوست', 'پنجره'], en: 'bread · night · friend · window' },
    ],
  },
];
