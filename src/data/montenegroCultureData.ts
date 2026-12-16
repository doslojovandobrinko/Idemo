/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Montenegro — Exclusive Cultural Briefings, Quiz, Local Wisdom,
 * Social Codes & Slang, Seasonal Highlights, and Country Language Labels.
 *
 * Strictly Montenegro-only: zero references to Serbia, Belgrade, or RSD.
 */

import type { CountryId } from '../config/countries';
import type { UsefulTip, DidYouKnow } from '../types';
import type { QuizQuestion } from './culturalQuizData';
import type { SlangTerm } from '../components/SlangCrypt';

export interface CountryLanguageOption {
  code: 'sr' | 'hu' | 'en' | 'es' | 'de' | 'ru' | 'zh';
  label: string;
  badge: string;
}

export function getLanguagesForCountry(countryId: CountryId = 'serbia'): CountryLanguageOption[] {
  const serbianRegionalOption: CountryLanguageOption =
    countryId === 'montenegro'
      ? { code: 'sr', label: 'Crnogorski', badge: 'ME' }
      : countryId === 'croatia'
        ? { code: 'sr', label: 'Hrvatski', badge: 'HR' }
        : { code: 'sr', label: 'Srpski', badge: 'SR' };

  const hungarianOption: CountryLanguageOption = { code: 'hu', label: 'Magyar', badge: 'HU' };

  const primaryLocalOptions: CountryLanguageOption[] =
    countryId === 'hungary'
      ? [hungarianOption, serbianRegionalOption]
      : [serbianRegionalOption, hungarianOption];

  return [
    ...primaryLocalOptions,
    { code: 'en', label: 'English', badge: 'EN' },
    { code: 'es', label: 'Español', badge: 'ES' },
    { code: 'de', label: 'Deutsch', badge: 'DE' },
    { code: 'ru', label: 'Русский', badge: 'RU' },
    { code: 'zh', label: '中文', badge: 'ZH' },
  ];
}

export function getLanguageBadgeForCountry(langCode: string, countryId: CountryId = 'serbia'): string {
  const normalized = String(langCode || 'en').toLowerCase();
  if (normalized === 'hu') {
    return 'HU';
  }
  if (normalized === 'sr') {
    if (countryId === 'montenegro') return 'ME';
    if (countryId === 'croatia') return 'HR';
    return 'SR';
  }
  return normalized.toUpperCase();
}

// ============================================================================
// 1. MONTENEGRO CULTURAL QUIZ POOL (18 Questions across all 6 Regions)
// ============================================================================
export const MONTENEGRO_CULTURAL_QUIZ_POOL: QuizQuestion[] = [
  {
    id: 'me-quiz-01-ecological-state',
    category: 'National Identity',
    question: {
      en: 'In 1991, Montenegro made environmental history at Žabljak by becoming the first country in the world to declare itself what in its constitution?',
      sr: 'Godine 1991. na Žabljaku, Crna Gora je ušla u istoriju kao prva država na svijetu koja je Ustavom proglašena čime?',
      es: 'En 1991, Montenegro hizo historia ambiental en Žabljak al declararse en su constitución como el primer país del mundo en ser qué?',
      de: '1991 schrieb Montenegro in Žabljak Geschichte, als es sich als erstes Land der Welt in seiner Verfassung wozu erklärte?',
      ru: 'В 1991 году в Жабляке Черногория вошла в историю, первой в мире провозгласив себя в конституции каким государством?',
      zh: '1991年在扎布利亚克，黑山在宪法中宣布自己成为世界上第一个什么国家？',
    },
    options: {
      en: ['An Ecological State', 'A Carbon-Zero Republic', 'A Maritime Sanctuary', 'An Alpine Biosphere'],
      sr: ['Ekološka država', 'Ugljenično neutralna republika', 'Pomorski rezervat', 'Alpska biosfera'],
      es: ['Un Estado Ecológico', 'Una República Cero Carbono', 'Un Santuario Marítimo', 'Una Biosfera Alpina'],
      de: ['Ein Ökologischer Staat', 'Eine CO₂-freie Republik', 'Ein Meeresschutzgebiet', 'Eine Alpine Biosphäre'],
      ru: ['Экологическим государством', 'Безуглеродной республикой', 'Морским заповедником', 'Альпийской биосферой'],
      zh: ['生态国家', '零碳共和国', '海洋保护国', '高山生物圈'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'On September 20, 1991, the Declaration of the Ecological State of Montenegro was adopted in Žabljak beneath Durmitor, enshrining environmental stewardship at the heart of national identity.',
      sr: '20. septembra 1991. na Žabljaku je usvojena Deklaracija o ekološkoj državi Crnoj Gori, čime je zaštita prirode upisana u samo srce državnog identiteta.',
      es: 'El 20 de septiembre de 1991 se adoptó en Žabljak la Declaración del Estado Ecológico de Montenegro, situando la protección ambiental en el centro de su identidad.',
      de: 'Am 20. September 1991 wurde in Žabljak die Erklärung zum Ökologischen Staat Montenegro verabschiedet und machte Naturschutz zum Verfassungsprinzip.',
      ru: '20 сентября 1991 года в Жабляке была принята Декларация об экологическом государстве Черногория, закрепившая охрану природы в конституции.',
      zh: '1991年9月20日，黑山在杜米托尔山下的扎布利亚克通过《生态国家宣言》，将自然保护写入国家宪法核心。',
    },
    recommendedRecIds: ['me-durmitor-01', 'me-durmitor-04'],
  },
  {
    id: 'me-quiz-02-our-lady-rocks',
    category: 'Boka Bay Heritage',
    question: {
      en: 'How was the iconic islet of Our Lady of the Rocks (Gospa od Škrpjela) off the coast of Perast created?',
      sr: 'Kako je nastalo čuveno ostrvo Gospa od Škrpjela naspram Perasta?',
      es: '¿Cómo se creó el icónico islote de Nuestra Señora de las Rocas frente a Perast?',
      de: 'Wie entstand die berühmte Insel Maria vom Felsen (Gospa od Škrpjela) vor Perast?',
      ru: 'Как был создан знаменитый остров Богородицы на Рифе (Госпа од Шкрпьела) у берегов Пераста?',
      zh: '佩拉斯特海岸边著名的“岩石圣母岛”是如何形成的？',
    },
    options: {
      en: [
        'Built stone-by-stone by local sailors dropping rocks and scuttled ships since 1452',
        'Formed by a medieval underwater volcanic eruption',
        'Carved by Venetian engineers from a natural peninsula',
        'Shaped by river silt washed down from Mount Lovćen',
      ],
      sr: [
        'Nasipanjem kamenja i potapanjem starih jedrenjaka bokeljskih pomoraca od 1452. godine',
        'Podvodnom vulkanskom erupcijom u srednjem vijeku',
        'Prokopavanjem prirodnog poluostrva za vrijeme Mletačke republike',
        'Nanosom rijeka koje se slivaju sa Lovćena',
      ],
      es: [
        'Construido piedra a piedra por marineros locales hundiendo rocas y viejos barcos desde 1452',
        'Formado por una erupción volcánica submarina medieval',
        'Tallado por ingenieros venecianos en una península natural',
        'Creado por sedimentos bajados del monte Lovćen',
      ],
      de: [
        'Seit 1452 Stein für Stein von Seeleuten durch Versenken von Felsen und alten Schiffen aufgeschüttet',
        'Durch einen mittelalterlichen Unterwasservulkan entstanden',
        'Von venezianischen Ingenieuren aus einer Halbinsel geschnitten',
        'Durch Flussablagerungen vom Berg Lovćen geformt',
      ],
      ru: [
        'Насыпан камень за камнем местными моряками, сбрасывавшими камни и старые суда с 1452 года',
        'Образовался после средневекового подводного извержения',
        'Отделён венецианскими инженерами от природного полуострова',
        'Намыт горными потоками со склонов Ловчена',
      ],
      zh: [
        '自1452年起由当地水手投放石块与沉船逐石堆砌而成',
        '由中世纪海底火山喷发形成',
        '由威尼斯工程师从天然半岛开凿而成',
        '由洛夫琴山冲刷而下的泥沙堆积而成',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'After two Perast brothers discovered an icon on a sea reef in 1452, sailors vowed to drop stones around it after every safe voyage. The custom lives on every July 22 during the Fašinada boat procession.',
      sr: 'Nakon što su dvojica braće iz Perasta 1452. pronašla ikonu na morskoj hridi, pomorci su poslije svake sigurne plovidbe bacali kamenje. Običaj i danas živi svakog 22. jula kroz svečanost Fašinada.',
      es: 'Tras hallarse un icono en un arrecife en 1452, los marineros arrojaron piedras tras cada viaje seguro; la tradición pervive cada 22 de julio con la procesión de la Fašinada.',
      de: 'Nachdem 1452 eine Ikone auf einem Riff gefunden wurde, versenkten Seeleute nach jeder glücklichen Heimkehr Steine – ein Brauch, der jeden 22. Juli bei der Fašinada gefeiert wird.',
      ru: 'После обретения иконы на рифе в 1452 году моряки сбрасывали камни после каждого благополучного плавания; традиция Фашинада жива каждое 22 июля.',
      zh: '1452年当地渔民在暗礁上发现圣像后，水手们每次平安归航都会投石扩岛；每年7月22日的法希纳达船队节仍延续着这一传统。',
    },
    recommendedRecIds: ['me-boka-01', 'me-boka-03'],
  },
  {
    id: 'me-quiz-03-tara-canyon',
    category: 'Alpine Wonders',
    question: {
      en: 'How deep is Montenegro’s UNESCO-listed Tara River Canyon—the deepest river gorge in Europe?',
      sr: 'Koliko je dubok kanjon rijeke Tare u Crnoj Gori — najdublji riječni kanjon u Evropi?',
      es: '¿Qué profundidad alcanza el cañón del río Tara en Montenegro, el más profundo de Europa?',
      de: 'Wie tief ist die zum UNESCO-Welterbe gehörende Tara-Schlucht in Montenegro – die tiefste Europas?',
      ru: 'Какова глубина каньона реки Тара в Черногории — самого глубокого речного каньона Европы?',
      zh: '被列入联合国教科文组织名录的欧洲最深河谷——黑山塔拉河峡谷有多深？',
    },
    options: {
      en: ['Around 450 meters', 'Around 800 meters', 'Around 1,300 meters', 'Around 2,100 meters'],
      sr: ['Oko 450 metara', 'Oko 800 metara', 'Oko 1.300 metara', 'Oko 2.100 metara'],
      es: ['Unos 450 metros', 'Unos 800 metros', 'Unos 1.300 metros', 'Unos 2.100 metros'],
      de: ['Rund 450 Meter', 'Rund 800 Meter', 'Rund 1.300 Meter', 'Rund 2.100 Meter'],
      ru: ['Около 450 метров', 'Около 800 метров', 'Около 1 300 метров', 'Около 2 100 метров'],
      zh: ['约450米', '约800米', '约1,300米', '约2,100米'],
    },
    correctAnswerIndex: 2,
    explanation: {
      en: 'Reaching 1,300 meters at its deepest point, the Tara Canyon is Europe’s deepest gorge and second in the world only to the Grand Canyon—nicknamed the "Tear of Europe" for its drinkable emerald water.',
      sr: 'Sa dubinom do 1.300 metara, kanjon Tare je najdublji u Evropi i drugi na svijetu posle Velikog kanjona, a zbog kristalne pitke vode nosi naziv „Suza Evrope“.',
      es: 'Con 1.300 metros de profundidad máxima, es el cañón más profundo de Europa y segundo del mundo tras el Gran Cañón, apodado la "Lágrima de Europa" por su agua potable.',
      de: 'Mit bis zu 1.300 Metern Tiefe ist die Tara-Schlucht die tiefste Europas und weltweit die zweittiefste nach dem Grand Canyon – berühmt als „Träne Europas“.',
      ru: 'Достигая 1 300 метров в глубину, каньон Тары — глубочайший в Европе и второй в мире после Гранд-Каньона, прозванный «Слезой Европы» за чистейшую питьевую воду.',
      zh: '塔拉峡谷最深达1,300米，是欧洲最深、世界第二深的峡谷（仅次于科罗拉多大峡谷），因清澈可直饮的碧水被誉为“欧洲之泪”。',
    },
    recommendedRecIds: ['me-durmitor-02', 'me-durmitor-03'],
  },
  {
    id: 'me-quiz-04-old-olive-bar',
    category: 'Ancient Living Heritage',
    question: {
      en: 'Approximately how old is Stara Maslina (the Old Olive Tree) in Mirovica near Stari Bar—still bearing fruit today?',
      sr: 'Koliko je približno stara Stara maslina u Mirovici kod Starog Bara, koja i danas rađa plodove?',
      es: '¿Qué antigüedad aproximada tiene el Olivo Viejo (Stara Maslina) de Mirovica, cerca de Stari Bar?',
      de: 'Wie alt ist der Alte Olivenbaum (Stara Maslina) in Mirovica bei Stari Bar ungefähr?',
      ru: 'Сколько примерно лет Старой оливе (Стара Маслина) в Мировице близ Старого Бара, которая плодоносит до сих пор?',
      zh: '巴尔古城附近米罗维察的古橄榄树（Stara Maslina）至今仍在结果，它的树龄大约是多少年？',
    },
    options: {
      en: ['Around 600 years', 'Around 1,100 years', 'Over 2,200 years', 'Around 400 years'],
      sr: ['Oko 600 godina', 'Oko 1.100 godina', 'Preko 2.200 godina', 'Oko 400 godina'],
      es: ['Unos 600 años', 'Unos 1.100 años', 'Más de 2.200 años', 'Unos 400 años'],
      de: ['Rund 600 Jahre', 'Rund 1.100 Jahre', 'Über 2.200 Jahre', 'Rund 400 Jahre'],
      ru: ['Около 600 лет', 'Около 1 100 лет', 'Более 2 200 лет', 'Около 400 лет'],
      zh: ['约600年', '约1,100年', '超过2,200年', '约400年'],
    },
    correctAnswerIndex: 2,
    explanation: {
      en: 'Radiocarbon analysis dates Bar’s Old Olive Tree to over 2,200 years old, making it one of the oldest living olive trees in the entire Mediterranean—and traditionally a sacred reconciliation place for coastal families.',
      sr: 'Starost Stare masline procjenjuje se na preko 2.200 godina, što je čini jednom od najstarijih živih maslina na Mediteranu i vjekovnim simbolom pomirenja u Baru.',
      es: 'Con más de 2.200 años de antigüedad, es uno de los olivos vivos más antiguos del Mediterráneo y un histórico lugar de reconciliación para las familias locales.',
      de: 'Mit über 2.200 Jahren zählt der Baum zu den ältesten lebenden Olivenbäumen des Mittelmeerraums und diente traditionell als Ort der Versöhnung.',
      ru: 'Возраст Старой оливы превышает 2 200 лет — это одно из старейших живых оливковых деревьев Средиземноморья и традиционное место примирения семей.',
      zh: '这棵古橄榄树树龄超过2,200年，是整个地中海地区最古老的活体橄榄树之一，历来象征着沿海家族的和解与长青。',
    },
    recommendedRecIds: ['me-ulcinj-01', 'me-ulcinj-05'],
  },
  {
    id: 'me-quiz-05-njegos-mausoleum',
    category: 'Royal & Literary Heritage',
    question: {
      en: 'How many stone steps ascend through the mountain tunnel to reach Njegoš Mausoleum atop Jezerski Peak on Mount Lovćen?',
      sr: 'Koliko kamenih stepenika vodi kroz planinski tunel do Njegoševog mauzoleja na Jezerskom vrhu Lovćena?',
      es: '¿Cuántos escalones de piedra suben por el túnel hasta el Mausoleo de Njegoš en la cima Jezerski del monte Lovćen?',
      de: 'Wie viele Steinstufen führen durch den Bergtunnel hinauf zum Njegoš-Mausoleum auf dem Jezerski-Gipfel des Lovćen?',
      ru: 'Сколько каменных ступеней ведёт через горный тоннель к мавзолею Негоша на вершине Езерски-Врх горы Ловчен?',
      zh: '沿着山间隧道登上洛夫琴山耶泽尔斯基峰顶的涅戈什陵墓，需要攀登多少级石阶？',
    },
    options: {
      en: ['120 steps', '250 steps', '461 steps', '900 steps'],
      sr: ['120 stepenika', '250 stepenika', '461 stepenik', '900 stepenika'],
      es: ['120 escalones', '250 escalones', '461 escalones', '900 escalones'],
      de: ['120 Stufen', '250 Stufen', '461 Stufen', '900 Stufen'],
      ru: ['120 ступеней', '250 ступеней', '461 ступень', '900 ступеней'],
      zh: ['120级', '250级', '461级', '900级'],
    },
    correctAnswerIndex: 2,
    explanation: {
      en: 'Exactly 461 limestone steps climb to the granite mausoleum at 1,657 meters—the highest mausoleum in the world—celebrating poet-ruler Petar II Petrović-Njegoš.',
      sr: 'Tačno 461 stepenik vodi do granitnog mauzoleja na 1.657 metara visine — najvišeg mauzoleja na svijetu — posvećenog vladaru i pjesniku Petru II Petroviću Njegošu.',
      es: 'Exactamente 461 escalones ascienden hasta los 1.657 metros del mausoleo más alto del mundo, dedicado al poeta y gobernante Petar II Petrović-Njegoš.',
      de: 'Genau 461 Stufen führen auf 1.657 Meter Höhe zum höchstgelegenen Mausoleum der Welt für den Dichterfürsten Petar II. Petrović-Njegoš.',
      ru: 'Ровно 461 ступень ведёт на высоту 1 657 метров к самому высокому мавзолею в мире, посвящённому поэту и правителю Петру II Петровичу Негошу.',
      zh: '整整461级石阶通往海拔1,657米的全球最高陵墓，纪念黑山诗人兼统治者彼得二世·彼得罗维奇-涅戈什。',
    },
    recommendedRecIds: ['me-lovcen-01', 'me-lovcen-04'],
  },
  {
    id: 'me-quiz-06-vranac-birthplace',
    category: 'Montenegrin Wine',
    question: {
      en: 'Which sun-drenched region above Lake Skadar is recognized as the ancestral birthplace of Montenegro’s flagship Vranac red grape?',
      sr: 'Koja sunčana regija iznad Skadarskog jezera važi za vjekovnu postojbinu autohtone crnogorske sorte grožđa Vranac?',
      es: '¿Qué soleada región sobre el lago Skadar es reconocida como la cuna ancestral de la uva tinta autóctona Vranac?',
      de: 'Welche sonnenverwöhnte Region oberhalb des Skutarisees gilt als Urheimat der autochthonen Rebsorte Vranac?',
      ru: 'Какой солнечный регион над Скадарским озером считается исторической родиной флагманского автохтонного винограда Вранац?',
      zh: '斯库台湖上方哪片阳光充沛的丘陵产区被公认为黑山旗舰本土红葡萄“弗拉纳茨（Vranac）”的发源地？',
    },
    options: {
      en: ['Crmnica', 'Durmitor', 'Luštica', 'Biogradska Gora'],
      sr: ['Crmnica', 'Durmitor', 'Luštica', 'Biogradska gora'],
      es: ['Crmnica', 'Durmitor', 'Luštica', 'Biogradska Gora'],
      de: ['Crmnica', 'Durmitor', 'Luštica', 'Biogradska Gora'],
      ru: ['Црмница', 'Дурмитор', 'Луштица', 'Биоградска-Гора'],
      zh: ['茨尔姆尼察（Crmnica）', '杜米托尔', '卢什蒂察', '比奥格勒山'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Crmnica’s limestone slopes between the Adriatic ridge and Lake Skadar nurtured Vranac ("Black Stallion") for centuries; historic wine villages like Godinje still host intimate family cellar tastings.',
      sr: 'Kamenite padine Crmnice između primorskog vijenca i Skadarskog jezera vjekovima su gajile Vranac, a stara sela poput Godinja i danas čuvaju autentične porodične podrume.',
      es: 'Las laderas calizas de Crmnica entre el Adriático y el lago Skadar cultivan Vranac desde hace siglos; aldeas como Godinje aún conservan bodegas familiares centenarias.',
      de: 'Die Kalksteinhänge von Crmnica zwischen Adria und Skutarisee pflegen den Vranac seit Jahrhunderten; Weindörfer wie Godinje laden zu familiären Kellerverkostungen ein.',
      ru: 'Известняковые склоны Црмницы между Адриатикой и Скадарским озером веками дарили миру вино Вранац, а в селе Годинье до сих пор открыты семейные погреба.',
      zh: '介于亚得里亚海山脊与斯库台湖之间的茨尔姆尼察石灰岩坡地数百年来孕育了弗拉纳茨葡萄，戈迪涅等古村至今保留着家族酒窖品鉴传统。',
    },
    recommendedRecIds: ['me-skadar-02', 'me-skadar-04'],
  },
  {
    id: 'me-quiz-07-skadar-pelicans',
    category: 'Wildlife & Wetlands',
    question: {
      en: 'Lake Skadar National Park is one of Europe’s final nesting sanctuaries for which majestic, rare bird species?',
      sr: 'Nacionalni park Skadarsko jezero jedno je od posljednjih evropskih gnezdišta koje rijetke i veličanstvene ptice?',
      es: 'El Parque Nacional del Lago Skadar es uno de los últimos santuarios europeos de anidación de qué rara y majestuosa ave?',
      de: 'Der Nationalpark Skutarisee ist eines der letzten europäischen Brutgebiete für welchen seltenen und majestätischen Vogel?',
      ru: 'Национальный парк Скадарское озеро — одно из последних в Европе мест гнездования какой редкой величественной птицы?',
      zh: '斯库台湖国家公园是欧洲仅存的哪一种珍稀大型鸟类的重要筑巢栖息地？',
    },
    options: {
      en: ['Dalmatian Pelican', 'Golden Flamingo', 'Snowy Albatross', 'Adriatic Puffin'],
      sr: ['Kudravi pelikan', 'Zlatni flamingo', 'Sniježni albatros', 'Jadranski pafin'],
      es: ['Pelícano ceñudo (dálmata)', 'Flamenco dorado', 'Albatros nival', 'Frailecillo adriático'],
      de: ['Krauskopfpelikan', 'Goldflamingo', 'Schneealbatros', 'Adria-Papageitaucher'],
      ru: ['Кудрявый пеликан', 'Золотой фламинго', 'Снежный альбатрос', 'Адриатический тупик'],
      zh: ['卷羽鹈鹕', '金色火烈鸟', '雪白信天翁', '亚得里亚海鹦'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'With a wingspan exceeding three meters, the Dalmatian pelican (kudravi pelikan) is the living emblem of Lake Skadar—best spotted quietly at dawn from eco-boats departing Virpazar.',
      sr: 'Sa rasponom krila preko tri metra, kudravi pelikan je živi simbol Skadarskog jezera i najbolje se posmatra u ranim jutarnjim satima iz tihih drvenih čunova iz Virpazara.',
      es: 'Con más de tres metros de envergadura, el pelícano ceñudo es el emblema vivo del lago Skadar y se avista al amanecer desde embarcaciones silenciosas desde Virpazar.',
      de: 'Mit über drei Metern Spannweite ist der Krauskopfpelikan das Wahrzeichen des Skutarisees und lässt sich frühmorgens ab Virpazar lautlos beobachten.',
      ru: 'С размахом крыльев свыше трёх метров кудрявый пеликан стал живым символом Скадарского озера; его лучше всего наблюдать на рассвете с эко-лодок из Вирпазара.',
      zh: '翼展超过三米的卷羽鹈鹕是斯库台湖的活招牌，清晨从维尔帕扎尔乘坐静音生态木船最易观赏。',
    },
    recommendedRecIds: ['me-skadar-03', 'me-skadar-01'],
  },
  {
    id: 'me-quiz-08-cetinje-capital',
    category: 'Royal Capital',
    question: {
      en: 'Before Podgorica became Montenegro’s administrative capital, which cool highland valley town beneath Mount Lovćen served as the historic Royal Capital with twelve foreign embassies?',
      sr: 'Prije nego što je Podgorica postala administrativni centar, koji grad u podnožju Lovćena je bio istorijska Prijestonica sa dvanaest stranih poslanstava?',
      es: 'Antes de que Podgorica fuera la capital administrativa, ¿qué ciudad de montaña bajo el monte Lovćen fue la Capital Real histórica con doce embajadas?',
      de: 'Welche Hochtalstadt am Fuß des Lovćen diente vor Podgorica als historische Königsstadt mit zwölf ausländischen Gesandtschaften?',
      ru: 'Какой высокогорный город у подножия Ловчена был исторической Королевской столицей Черногории с двенадцатью иностранными посольствами?',
      zh: '在波德戈里察成为行政首都之前，洛夫琴山脚下哪座拥有十二座外国使馆的古镇曾是黑山历史上的王都？',
    },
    options: {
      en: ['Cetinje', 'Kotor', 'Nikšić', 'Ulcinj'],
      sr: ['Cetinje', 'Kotor', 'Nikšić', 'Ulcinj'],
      es: ['Cetinje', 'Kotor', 'Nikšić', 'Ulcinj'],
      de: ['Cetinje', 'Kotor', 'Nikšić', 'Ulcinj'],
      ru: ['Цетине', 'Котор', 'Никшич', 'Улцинь'],
      zh: ['采蒂涅（Cetinje）', '科托尔', '尼克希奇', '乌尔齐尼'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Founded in 1482 by Ivan Crnojević, Cetinje remains Montenegro’s official Old Royal Capital (Prijestonica), preserving ornate 19th-century European embassy buildings along shaded linden avenues.',
      sr: 'Osnovano 1482. godine od strane Ivana Crnojevića, Cetinje je i danas zvanična Prijestonica Crne Gore, poznata po elegantnim zgradama starih evropskih poslanstava pod lipama.',
      es: 'Fundada en 1482 por Ivan Crnojević, Cetinje sigue siendo la Antigua Capital Real oficial de Montenegro, con elegantes embajadas del siglo XIX bajo avenidas de tilos.',
      de: '1482 von Ivan Crnojević gegründet, ist Cetinje bis heute die offizielle Alte Königsstadt mit prachtvollen Botschaftsvillen des 19. Jahrhunderts entlang schattiger Lindenalleen.',
      ru: 'Основанное в 1482 году Иваном Црноевичем, Цетине остаётся официальной исторической столицей с элегантными зданиями европейских посольств XIX века под липами.',
      zh: '由伊万·茨尔诺耶维奇建于1482年的采蒂涅至今仍是黑山法定的历史王都，椴树林荫大道旁完好保留着19世纪欧洲各国使馆建筑。',
    },
    recommendedRecIds: ['me-lovcen-02', 'me-lovcen-05'],
  },
  {
    id: 'me-quiz-09-kotor-fortress-steps',
    category: 'Coastal Fortifications',
    question: {
      en: 'Roughly how many Venetian stone steps climb from Kotor Old Town to the hilltop San Giovanni Fortress overlooking the inner bay?',
      sr: 'Otprilike koliko venecijanskih kamenih stepenika vodi od Starog grada Kotora do tvrđave San Đovani iznad zaliva?',
      es: '¿Aproximadamente cuántos escalones venecianos suben desde el casco antiguo de Kotor hasta la fortaleza de San Giovanni?',
      de: 'Wie viele venezianische Steinstufen führen ungefähr von der Altstadt Kotors hinauf zur Festung San Giovanni?',
      ru: 'Примерно сколько венецианских каменных ступеней ведёт из Старого города Котора к крепости Сан-Джованни?',
      zh: '从科托尔古城攀登至俯瞰内湾的圣约翰堡垒，大约需要走多少级威尼斯石阶？',
    },
    options: {
      en: ['400 steps', '750 steps', '1,350 steps', '2,400 steps'],
      sr: ['400 stepenika', '750 stepenika', '1.350 stepenika', '2.400 stepenika'],
      es: ['400 escalones', '750 escalones', '1.350 escalones', '2.400 escalones'],
      de: ['400 Stufen', '750 Stufen', '1.350 Stufen', '2.400 Stufen'],
      ru: ['400 ступеней', '750 ступеней', '1 350 ступеней', '2 400 ступеней'],
      zh: ['400级', '750级', '1,350级', '2,400级'],
    },
    correctAnswerIndex: 2,
    explanation: {
      en: 'About 1,350 limestone steps ascend 280 vertical meters along Kotor’s 4.5-kilometer defensive wall—best tackled at dawn before summer sun warms the karst cliff.',
      sr: 'Oko 1.350 kamenih stepenika penje se 280 metara visoko duž 4,5 kilometra dugih kotorskih zidina — najljepše je krenuti u zoru dok je kamen još svjež.',
      es: 'Unos 1.350 escalones suben 280 metros verticales a lo largo de los 4,5 km de murallas de Kotor; lo ideal es ascender al amanecer.',
      de: 'Rund 1.350 Stufen erklimmen 280 Höhenmeter entlang der 4,5 km langen Stadtmauer von Kotor – am eindrucksvollsten im kühlen Morgenlicht.',
      ru: 'Около 1 350 ступеней поднимаются на 280 метров вдоль 4,5-километровых крепостных стен Котора — лучше всего выходить на рассвете.',
      zh: '约1,350级石灰岩石阶沿4.5公里古城墙攀升280米，清晨凉爽时分登顶视野最佳。',
    },
    recommendedRecIds: ['me-boka-02', 'me-boka-01'],
  },
  {
    id: 'me-quiz-10-biogradska-rainforest',
    category: 'Primeval Nature',
    question: {
      en: 'Biogradska Gora National Park preserves one of Europe’s last three virgin rainforests. Since which year has it been formally protected?',
      sr: 'Nacionalni park Biogradska gora čuva jednu od posljednje tri prašume u Evropi. Od koje godine je pod zvaničnom zaštitom?',
      es: 'El Parque Nacional Biogradska Gora protege uno de los últimos tres bosques primarios de Europa. ¿Desde qué año está protegido oficialmente?',
      de: 'Der Nationalpark Biogradska Gora bewahrt einen der letzten drei Urwälder Europas. Seit welchem Jahr steht er unter Schutz?',
      ru: 'Национальный парк Биоградска-Гора хранит один из трёх последних первобытных лесов Европы. С какого года он официально охраняется?',
      zh: '比奥格勒山国家公园保存着欧洲仅存的三大原始森林之一，它最早于哪一年获得官方保护？',
    },
    options: {
      en: ['1878 (just six years after Yellowstone)', '1924', '1952', '1979'],
      sr: ['1878. godine (samo šest godina poslije Jeloustona)', '1924. godine', '1952. godine', '1979. godine'],
      es: ['1878 (solo seis años después de Yellowstone)', '1924', '1952', '1979'],
      de: ['1878 (nur sechs Jahre nach Yellowstone)', '1924', '1952', '1979'],
      ru: ['С 1878 года (всего через 6 лет после Йеллоустона)', 'С 1924 года', 'С 1952 года', 'С 1979 года'],
      zh: ['1878年（仅比黄石公园晚六年）', '1924年', '1952年', '1979年'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'In 1878, Prince Nikola Petrović-Njegoš declared Biogradska Gora a protected royal reserve ("Knjazev zabran"), saving 500-year-old beeches and firs for future generations.',
      sr: 'Knjaz Nikola Petrović-Njegoš proglasio je Biogradsku goru zaštićenim „Knjaževim zabranom“ još 1878. godine, sačuvavši petovjekovne bukve i jele do danas.',
      es: 'En 1878, el príncipe Nikola declaró el bosque reserva real protegida, preservando hayas y abetos de 500 años hasta la actualidad.',
      de: '1878 stellte Fürst Nikola den Wald als königliches Schutzgebiet unter Schutz und rettete bis heute 500 Jahre alte Buchen und Tannen.',
      ru: 'В 1878 году князь Никола объявил Биоградску-Гору заповедным «Княжевым забраном», сохранив 500-летние буки и пихты.',
      zh: '1878年尼古拉亲王将比奥格勒山划为皇家禁伐保护区，使树龄逾五百年的古山毛榉与冷杉得以完整存世。',
    },
    recommendedRecIds: ['me-durmitor-04', 'me-durmitor-01'],
  },
  {
    id: 'me-quiz-11-njegusi-microclimate',
    category: 'Montenegrin Gastronomy',
    question: {
      en: 'Why does the highland village of Njeguši at 900 meters produce Montenegro’s most celebrated air-cured pršut ham?',
      sr: 'Zašto planinsko selo Njeguši na 900 metara visine daje najčuveniji sušeni pršut u Crnoj Gori?',
      es: '¿Por qué el pueblo de montaña de Njeguši, a 900 metros, produce el jamón curado pršut más célebre de Montenegro?',
      de: 'Warum bringt das Bergdorf Njeguši auf 900 Metern Montenegros berühmtesten luftgetrockneten Pršut-Schinken hervor?',
      ru: 'Почему горное село Негуши на высоте 900 метров славится лучшим вяленым пршутом в Черногории?',
      zh: '为什么海拔900米的涅古什山村能出产黑山最负盛名的风干火腿（Pršut）？',
    },
    options: {
      en: [
        'Crisp Lovćen mountain air collides with warm Adriatic sea breezes, paired with slow beechwood smoking',
        'It is cured inside underground coastal salt caves',
        'It is aged exclusively in oak wine barrels',
        'It is sun-dried on the pebble beaches of Budva',
      ],
      sr: [
        'Sudar planinskog vazduha sa Lovćena i morskog povjetarca sa Jadrana, uz lagano dimljenje na bukovini',
        'Suši se isključivo u podzemnim morskim pećinama',
        'Zrije u hrastovim vinskim buradima',
        'Suši se na suncu duž budvanskih plaža',
      ],
      es: [
        'El aire fresco del monte Lovćen choca con la brisa marina del Adriático junto a un lento ahumado en madera de haya',
        'Se cura dentro de cuevas marinas de sal',
        'Se madura exclusivamente en barricas de vino',
        'Se seca al sol en las playas de Budva',
      ],
      de: [
        'Kühle Lovćen-Bergluft trifft auf salzige Adriabrisen, kombiniert mit sanftem Räuchern über Buchenholz',
        'Er reift in unterirdischen Salzhöhlen an der Küste',
        'Er lagert ausschließlich in Eichenweinfässern',
        'Er wird an den Kiesstränden von Budva getrocknet',
      ],
      ru: [
        'Свежий горный воздух Ловчена встречается с тёплым бризом Адриатики в сочетании с копчением на буковых дровах',
        'Его выдерживают в подземных соляных пещерах',
        'Он созревает исключительно в винных бочках',
        'Его сушат на солнце на пляжах Будвы',
      ],
      zh: [
        '洛夫琴山清冽山风与亚得里亚海暖湿海风在此交汇，再辅以山毛榉木慢熏',
        '在沿海地下盐洞中熟成',
        '仅在橡木葡萄酒桶中陈化',
        '在布德瓦鹅卵石海滩上晒干',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Njeguši sits right on the climatic watershed between Mount Lovćen and the Bay of Kotor—sea salt air, alpine chill, and pure beechwood smoke create its signature silk texture.',
      sr: 'Njeguši leže na samom susretu lovćenske planinske i bokeljske morske klime — spoj čistog vazduha i dima bukovog drveta daje pršutu neponovljivu aromu.',
      es: 'Njeguši se asienta justo en el encuentro climático entre el monte Lovćen y la bahía de Kotor, logrando una curación irrepetible con humo de haya.',
      de: 'Njeguši liegt genau an der Klimascheide zwischen dem Lovćen und der Bucht von Kotor – diese Luftmischung plus Buchenrauch macht den Schinken einzigartig.',
      ru: 'Негуши расположены на границе горного и морского климата, а копчение на чистом буке придаёт пршуту неповторимый аромат.',
      zh: '涅古什恰处洛夫琴山与科托尔湾的气候交汇带，海洋盐风、山间冷流与纯山毛榉木烟熏共同造就了它柔润的口感。',
    },
    recommendedRecIds: ['me-lovcen-03', 'me-lovcen-01'],
  },
  {
    id: 'me-quiz-12-sveti-stefan',
    category: 'Adriatic Riviera',
    question: {
      en: 'Before becoming an icon of Mediterranean coastal serenity, what was the fifteenth-century fortified rocky islet of Sveti Stefan originally built to be?',
      sr: 'Prije nego što je postao simbol mediteranskog primorja, čemu je prvobitno služilo utvrđeno kameno ostrvo Sveti Stefan iz XV vijeka?',
      es: 'Antes de convertirse en icono del Adriático, ¿para qué se construyó originalmente el islote fortificado de Sveti Stefan en el siglo XV?',
      de: 'Wozu wurde die befestigte Felseninsel Sveti Stefan im 15. Jahrhundert ursprünglich erbaut?',
      ru: 'Для чего изначально в XV веке был построен укреплённый скалистый остров Свети-Стефан?',
      zh: '在成为亚得里亚海标志性景观之前，15世纪建成的圣斯特凡岩石小岛最初的用途是什么？',
    },
    options: {
      en: [
        'A walled coastal refuge and fishing village built by the twelve Paštrovići clans',
        'A Roman lighthouse outpost',
        'A Venetian shipyard for warships',
        'An Ottoman coastal spice market',
      ],
      sr: [
        'Utvrđeno primorsko utočište i ribarsko naselje dvanaest paštrovskih plemena',
        'Rimski svetionik na otvorenom moru',
        'Mletačko brodogradilište za ratne galije',
        'Osmanska primorska pijaca začina',
      ],
      es: [
        'Un refugio costero amurallado y pueblo pesquero de los doce clanes Paštrovići',
        'Un faro militar romano',
        'Un astillero veneciano de galeras',
        'Un mercado otomano de especias',
      ],
      de: [
        'Eine ummauerte Zuflucht und Fischersiedlung der zwölf Paštrovići-Clans',
        'Ein römischer Leuchtturm',
        'Eine venezianische Kriegsschiffwerft',
        'Ein osmanischer Gewürzmarkt',
      ],
      ru: [
        'Укреплённое прибрежное убежище и рыбацкое селение двенадцати племён Паштровичей',
        'Римский военный маяк',
        'Венецианская судоверфь для галер',
        'Османский рынок пряностей',
      ],
      zh: [
        '帕什特罗维奇十二氏族修建的海滨防御堡垒与渔村',
        '古罗马海上灯塔哨所',
        '威尼斯军舰造船厂',
        '奥斯曼沿海香料集市',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Each of the twelve historic Paštrovići families built a stone house within Sveti Stefan’s walls as a safe coastal fortress—linked today to the pine-shaded royal promenade of Miločer.',
      sr: 'Svako od dvanaest paštrovskih bratstava imalo je svoju kamenu kuću unutar zidina Svetog Stefana, povezanog danas borovom stazom sa Miločerskim parkom.',
      es: 'Cada una de las doce familias Paštrovići levantó su casa de piedra dentro de las murallas de Sveti Stefan, unido hoy por un sendero de pinos al parque Miločer.',
      de: 'Jede der zwölf Paštrovići-Familien besaß ein Steinhaus hinter den Mauern von Sveti Stefan, heute verbunden mit dem schattigen Pinienweg durch den Miločer-Park.',
      ru: 'Каждое из двенадцати братств Паштровичей построило каменный дом за стенами Свети-Стефана, соединённого сегодня сосновой тропой с парком Милочер.',
      zh: '帕什特罗维奇十二个家族各自在城墙内筑石屋避险，如今通过风景如画的米洛切尔松林步道与之相连。',
    },
    recommendedRecIds: ['me-budva-01', 'me-budva-04'],
  },
  {
    id: 'me-quiz-13-ada-bojana-sojenice',
    category: 'Southern Coast',
    question: {
      en: 'What are the traditional wooden stilt-houses lining the riverbanks of Ada Bojana near Ulcinj called in local Montenegrin speech?',
      sr: 'Kako se u lokalnom govoru zovu tradicionalne drvene ribarske kućice na stubovima iznad rijeke na Adi Bojani kod Ulcinja?',
      es: '¿Cómo se llaman localmente las tradicionales casas de madera sobre pilotes junto al río en Ada Bojana, cerca de Ulcinj?',
      de: 'Wie heißen die traditionellen hölzernen Pfahlbauten am Flussufer von Ada Bojana bei Ulcinj im lokalen Sprachgebrauch?',
      ru: 'Как на местном языке называются традиционные деревянные рыбацкие домики на сваях вдоль реки на Аде-Бояне у Улциня?',
      zh: '乌尔齐尼附近阿达博亚纳河岸边传统的木质高脚渔屋在当地称作什么？',
    },
    options: {
      en: ['Sojenice', 'Katuni', 'Ponte', 'Bastioni'],
      sr: ['Sojenice', 'Katuni', 'Ponte', 'Bastioni'],
      es: ['Sojenice', 'Katuni', 'Ponte', 'Bastioni'],
      de: ['Sojenice', 'Katuni', 'Ponte', 'Bastioni'],
      ru: ['Соенице (Sojenice)', 'Катуны', 'Понты', 'Бастионы'],
      zh: ['索耶尼采（Sojenice）', '卡图尼（Katuni）', '石码头（Ponte）', '堡垒（Bastioni）'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Timber sojenice sit on stilts right above the Bojana River where it meets the Adriatic, famed for traditional kalimera lift-nets and sunset wood-grilled Adriatic sea bass.',
      sr: 'Drvene sojenice na stubovima iznad rijeke Bojane na samom ušću u Jadran čuvene su po ribarskim mrežama kalimerama i svježoj ribi sa žara u zalazak sunca.',
      es: 'Las sojenice de madera sobre el río Bojana, junto a su desembocadura en el Adriático, son célebres por sus redes kalimera y su pescado fresco a la brasa al atardecer.',
      de: 'Die hölzernen Sojenice stehen direkt über der Bojana-Mündung und sind berühmt für traditionelle Kalimera-Netze und fangfrischen Fisch bei Sonnenuntergang.',
      ru: 'Деревянные соенице стоят прямо над водой Бояны у её впадения в море и славятся сетями-калимерами и свежей рыбой на углях на закате.',
      zh: '建在博亚纳河入海口水面木桩上的索耶尼采木屋，以传统手拉渔网和日落碳烤亚得里亚海鲈鱼闻名。',
    },
    recommendedRecIds: ['me-ulcinj-03', 'me-ulcinj-04'],
  },
  {
    id: 'me-quiz-14-sipcanik-cellar',
    category: 'Unique Architecture',
    question: {
      en: 'What was the dramatic 356-meter underground limestone tunnel of Šipčanik Wine Cellar near Podgorica originally carved for?',
      sr: 'Čemu je prvobitno bio namijenjen impozantni podzemni kameni tunel vinarije Šipčanik kod Podgorice, dug 356 metara?',
      es: '¿Para qué se excavó originalmente el impresionante túnel subterráneo de 356 metros de la bodega Šipčanik cerca de Podgorica?',
      de: 'Wofür wurde der 356 Meter lange unterirdische Felstunnel des Weinkellers Šipčanik bei Podgorica ursprünglich in den Berg gesprengt?',
      ru: 'Для чего изначально был прорублен 356-метровый подземный каменный тоннель винного погреба Шипчаник под Подгорицей?',
      zh: '波德戈里察附近长达356米的希普查尼克地下石灰岩酒窖隧道最初开凿时的用途是什么？',
    },
    options: {
      en: [
        'An underground aircraft hangar, later transformed into a natural 17–19°C wine vault',
        'A medieval Roman aqueduct',
        'A silver mine from the Venetian era',
        'A railway tunnel connecting Podgorica to Bar',
      ],
      sr: [
        'Podzemni vojni hangar za avione, pretvoren u prirodni vinski podrum na stalnih 17–19°C',
        'Rimski akvadukt za snabdijevanje vodom',
        'Mletački rudnik srebra',
        'Željeznički tunel ka luci Bar',
      ],
      es: [
        'Un hangar subterráneo de aviones, transformado en cava natural a 17–19 °C todo el año',
        'Un acueducto romano',
        'Una mina de plata veneciana',
        'Un túnel ferroviario hacia Bar',
      ],
      de: [
        'Ein unterirdischer Flugzeughangar, später verwandelt in einen Naturweinkeller mit konstanten 17–19 °C',
        'Ein römisches Aquädukt',
        'Eine venezianische Silbermine',
        'Ein Eisenbahntunnel nach Bar',
      ],
      ru: [
        'Подземный авиационный ангар, превращённый в идеальное винное хранилище с естественными 17–19 °C',
        'Древнеримский акведук',
        'Венецианский серебряный рудник',
        'Железнодорожный тоннель к Бару',
      ],
      zh: [
        '地下飞机机库，后改建为常年恒温17–19°C的天然地下酒窖',
        '古罗马输水渡槽',
        '威尼斯时期的银矿',
        '通往巴尔港的铁路隧道',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Resting 30 meters beneath Ćemovsko Polje—Europe’s largest single-parcel vineyard—the former underground hangar now ages over two million liters of Vranac and Krstač in oak casks.',
      sr: 'Smješten 30 metara ispod Ćemovskog polja — najvećeg vinograda u jednom kompleksu u Evropi — nekadašnji hangar danas čuva preko dva miliona litara vina u hrastovim buradima.',
      es: 'A 30 metros bajo Ćemovsko Polje —el mayor viñedo en una sola parcela de Europa—, el antiguo hangar envejece hoy más de dos millones de litros de vino.',
      de: '30 Meter unter dem größten zusammenhängenden Weinberg Europas (Ćemovsko Polje) reifen in dem ehemaligen Hangar heute über zwei Millionen Liter Wein.',
      ru: 'На глубине 30 метров под крупнейшим единым виноградником Европы (Чемовско поле) бывший ангар хранит более двух миллионов литров выдержанного вина.',
      zh: '这座昔日的地下机库位于欧洲最大单一连片葡萄园（切莫夫斯科原野）地下30米处，如今在橡木桶中陈酿着超过两百万升佳酿。',
    },
    recommendedRecIds: ['me-skadar-04', 'me-skadar-02'],
  },
  {
    id: 'me-quiz-15-ljuta-oysters',
    category: 'Coastal Culinary Craft',
    question: {
      en: 'What natural phenomenon makes the inner Boka Bay villages of Ljuta and Orahovac ideal for cultivating sweet oysters and mussels?',
      sr: 'Koja prirodna pojava čini sela Ljuta i Orahovac u Boki Kotorskoj idealnim za uzgoj slatkih dagnji i ostriga?',
      es: '¿Qué fenómeno natural convierte a las aldeas de Ljuta y Orahovac en la bahía de Kotor en el lugar ideal para ostras y mejillones?',
      de: 'Welches Naturphänomen macht die Dörfer Ljuta und Orahovac in der Bucht von Kotor ideal für süße Austern und Miesmuscheln?',
      ru: 'Какое природное явление делает деревни Люта и Ораховац в Боке Которской идеальными для выращивания устриц и мидий?',
      zh: '是什么自然现象让科托尔湾内的柳塔与奥拉霍瓦茨成为培育鲜甜牡蛎与贻贝的绝佳之地？',
    },
    options: {
      en: [
        'Cold underwater freshwater karst springs mixing cleanly with Adriatic saltwater',
        'Warm volcanic thermal vents beneath the bay',
        'Tidal Atlantic ocean currents entering daily',
        'Glacial runoff directly from Durmitor',
      ],
      sr: [
        'Hladni podvodni slatkovodni kraški izvori koji se miješaju sa čistom slanom vodom zaliva',
        'Topli vulkanski termalni izvori na dnu zaliva',
        'Snažne atlantske plimske struje',
        'Glečerski potoci koji teku direktno sa Durmitora',
      ],
      es: [
        'Manantiales kársticos subterráneos de agua dulce fría que se mezclan con el agua salada del Adriático',
        'Respiraderos volcánicos cálidos bajo la bahía',
        'Corrientes diarias del océano Atlántico',
        'Deshielo glacial directo desde Durmitor',
      ],
      de: [
        'Kalte unterirdische Süßwasser-Karstquellen, die sich mit dem salzigen Adriawasser mischen',
        'Warme vulkanische Thermalquellen am Meeresboden',
        'Tägliche atlantische Gezeitenströmungen',
        'Direktes Gletscherschmelzwasser vom Durmitor',
      ],
      ru: [
        'Холодные подводные пресные карстовые источники, смешивающиеся с морской водой залива',
        'Тёплые вулканические термальные ключи на дне',
        'Ежедневные атлантические приливные течения',
        'Прямой ледниковый сток с гор Дурмитора',
      ],
      zh: [
        '冰凉清澈的喀斯特地下淡水泉在此与亚得里亚海海水交融',
        '海湾底部的海底火山热泉',
        '每日涌入的大西洋潮汐洋流',
        '来自杜米托尔山的冰川直泄水流',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Cold, oxygen-rich karst springs emerge directly along the Ljuta shore, balancing salinity and nourishing Boka’s family-run shellfish farms for generations.',
      sr: 'Hladni kraški izvori bogati kiseonikom ulivaju se tik uz obalu Ljute, stvarajući savršen salinitet za porodična uzgajališta školjki.',
      es: 'Los fríos manantiales kársticos ricos en oxígeno brotan junto a la orilla de Ljuta, creando la salinidad perfecta para los viveros familiares de marisco.',
      de: 'Kalte, sauerstoffreiche Karstquellen münden direkt am Ufer von Ljuta und schaffen seit Generationen perfekte Bedingungen für Familien-Muschelfarmen.',
      ru: 'Холодные карстовые родники, богатые кислородом, бьют прямо у берега Люты, создавая идеальную солёность для семейных устричных ферм.',
      zh: '富含氧气的冷冽喀斯特泉水在柳塔岸边汇入海湾，调节了海水盐度，世代滋养着家族贝类养殖场。',
    },
    recommendedRecIds: ['me-boka-03', 'me-boka-04'],
  },
  {
    id: 'me-quiz-16-katun-kacamak',
    category: 'Highland Traditions',
    question: {
      en: 'In northern Montenegro’s summer shepherd settlements (katuns), what hearty dish is made by slow-beating highland potatoes and cornmeal with rich aged skorup cream?',
      sr: 'Koje tradicionalno planinsko jelo se na sjevernim crnogorskim katunima priprema dugim tucanjem krompira i kukuruznog brašna sa starim skorupom?',
      es: 'En los asentamientos veraniegos de pastores (katuns) del norte de Montenegro, ¿qué plato tradicional se elabora batiendo patata y harina de maíz con crema skorup?',
      de: 'Welches herzhafte Gericht wird auf den Sommer-Almhütten (Katuns) Nordmontenegros aus Kartoffeln, Maismehl und reifem Skorup-Rahm zubereitet?',
      ru: 'Какое сытное блюдо готовят на летних горных пастушьих катунах севера Черногории из картофеля, кукурузной муки и выдержанного скорупа?',
      zh: '在黑山北部夏季牧民木屋聚落（Katun）中，将高山土豆、玉米面与醇厚陈年奶皮（Skorup）反复搅打而成的传统名菜叫什么？',
    },
    options: {
      en: ['Kačamak', 'Buzara', 'Pasticada', 'Brodetto'],
      sr: ['Kačamak', 'Buzara', 'Pašticada', 'Brodet'],
      es: ['Kačamak', 'Buzara', 'Pašticada', 'Brodetto'],
      de: ['Kačamak', 'Buzara', 'Pašticada', 'Brodetto'],
      ru: ['Качамак', 'Бузара', 'Паштицада', 'Бродетто'],
      zh: ['卡查马克（Kačamak）', '布扎拉（Buzara）', '帕什蒂查达', '海鲜炖汤'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Montenegrin highland kačamak—hand-worked with a wooden pestle until velvety and served alongside tangy kiselo mlijeko (sour milk)—fuels mountain hikes across Durmitor and Bjelasica.',
      sr: 'Durmitorski kačamak, ručno tučen drvenim tučkom do svilenkaste strukture uz domaće kisjelo mlijeko, predstavlja najautentičniju trpezu crnogorskih planina.',
      es: 'El kačamak de montaña, trabajado a mano hasta quedar aterciopelado y servido con leche agria kiselo mlijeko, es la energía clásica de los senderos de Durmitor.',
      de: 'Der handgerührte Durmitor-Kačamak mit würzigem Skorup und frischer Sauermilch (Kisjelo mlijeko) ist die authentischste Stärkung der montenegrinischen Berge.',
      ru: 'Горный качамак, взбитый вручную деревянной толкушкой и подаваемый с густым кислым молоком, — кулинарный символ Дурмитора.',
      zh: '用木杵手工反复捣打至丝滑的高山卡查马克，配上一碗醇香酸奶（Kisjelo mlijeko），是畅游杜米托尔山区的地道能量盛宴。',
    },
    recommendedRecIds: ['me-durmitor-05', 'me-durmitor-03'],
  },
  {
    id: 'me-quiz-17-ulcinj-salina',
    category: 'Adriatic Ecology',
    question: {
      en: 'Behind Ulcinj’s 12-kilometer sandy Velika Plaža lies a 15-square-kilometer former saltworks now famed across Europe as a sanctuary for which pink wading birds?',
      sr: 'Iza 12 kilometara duge Velike plaže u Ulcinju prostire se nekadašnja solana od 15 km², danas čuvena širom Evrope po jatima kojih ružičastih ptica?',
      es: 'Detrás de la playa Velika Plaža de Ulcinj se extiende una antigua salina de 15 km², célebre hoy como santuario de qué aves rosadas?',
      de: 'Hinter dem 12 km langen Sandstrand Velika Plaža bei Ulcinj liegt eine 15 km² große ehemalige Saline, die heute als Schutzgebiet für welche rosa Vögel berühmt ist?',
      ru: 'За 12-километровым пляжем Велика Плажа в Улцине раскинулись бывшие солеварни площадью 15 км², прославившиеся как заповедник каких розовых птиц?',
      zh: '在乌尔齐尼12公里长的大海滩后方，占地15平方公里的古盐田保护区如今以哪一种粉色涉禽闻名欧洲？',
    },
    options: {
      en: ['Greater Flamingos', 'Roseate Spoonbills', 'Scarlet Ibises', 'Pink Herons'],
      sr: ['Flamingosi', 'Ružičaste kašikare', 'Crveni ibisi', 'Ružičaste čaplje'],
      es: ['Flamencos rosados', 'Espátulas rosadas', 'Ibis escarlata', 'Garzas rosadas'],
      de: ['Rosaflamingos', 'Rosalöffler', 'Scharlachsichler', 'Rosareiher'],
      ru: ['Розовые фламинго', 'Розовые колпицы', 'Алые ибисы', 'Розовые цапли'],
      zh: ['大红鹳（火烈鸟）', '粉红琵鹭', '美洲红鹮', '粉红苍鹭'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Ulcinj Salina Nature Park hosts over 250 bird species along the Adriatic flyway, with thousands of flamingos wading across its mirror-calm salt basins at dawn and dusk.',
      sr: 'Park prirode Ulcinjska solana okuplja preko 250 vrsta ptica na jadranskom migratornom putu, a hiljade flamingosa krase njene mirne bazene u zoru i sumrak.',
      es: 'El Parque Natural de la Salina de Ulcinj acoge más de 250 especies en la ruta migratoria del Adriático, con miles de flamencos reflejados en sus lagunas.',
      de: 'Der Naturpark Ulcinj Salina beherbergt über 250 Vogelarten entlang der Adria-Zugroute – besonders magisch mit Flamingos im Morgen- und Abendlicht.',
      ru: 'Природный парк Улциньская солеварня принимает более 250 видов птиц, а тысячи розовых фламинго украшают зеркальные лагуны на рассвете и закате.',
      zh: '乌尔齐尼盐田自然公园地处亚得里亚海候鸟迁徙走廊，栖息着逾250种鸟类，晨昏时分成群火烈鸟倒映在如镜的盐池中。',
    },
    recommendedRecIds: ['me-ulcinj-04', 'me-ulcinj-02'],
  },
  {
    id: 'me-quiz-18-ostrog-cliff',
    category: 'Sacred Landmarks',
    question: {
      en: 'Perched 900 meters above the Bjelopavlići valley, which iconic seventeenth-century Montenegrin sanctuary is sculpted directly into a sheer vertical limestone cliff?',
      sr: 'Uzdignuta 900 metara iznad Bjelopavlićke ravnice, koja čuvena svetinja iz XVII vijeka je uklesana direktno u vertikalnu krečnjačku stijenu?',
      es: 'Elevado a 900 metros sobre el valle de Bjelopavlići, ¿qué icónico santuario del siglo XVII está excavado directamente en un acantilado vertical?',
      de: 'Welches berühmte Heiligtum aus dem 17. Jahrhundert thront 900 Meter über dem Bjelopavlići-Tal direkt in einer senkrechten Felswand?',
      ru: 'Какая знаменитая святыня XVII века возвышается на 900 метров над Белопавличской долиной, будучи высеченной прямо в отвесной скале?',
      zh: '高悬于别洛帕夫利奇山谷上方900米、直接开凿于垂直石灰岩绝壁之中的17世纪黑山著名圣地是哪座？',
    },
    options: {
      en: ['Ostrog Monastery', 'Reževići Monastery', 'Kom Island Monastery', 'Cetinje Monastery'],
      sr: ['Manastir Ostrog', 'Manastir Reževići', 'Manastir Kom', 'Cetinjski manastir'],
      es: ['Monasterio de Ostrog', 'Monasterio de Reževići', 'Monasterio de Kom', 'Monasterio de Cetinje'],
      de: ['Kloster Ostrog', 'Kloster Reževići', 'Inselkloster Kom', 'Kloster Cetinje'],
      ru: ['Монастырь Острог', 'Монастырь Режевичи', 'Монастырь Ком', 'Цетинский монастырь'],
      zh: ['奥斯特罗格修道院', '雷热维奇修道院', '科姆岛修道院', '采蒂涅修道院'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Founded by Saint Basil of Ostrog in the 17th century, Upper Ostrog Monastery welcomes pilgrims and travelers of every faith into quiet rock-hewn chapels overlooking the Zeta valley.',
      sr: 'Osnovan od strane Svetog Vasilija Ostroškog u XVII vijeku, Gornji manastir Ostrog otvara svoja vrata putnicima svih vjera u tihim pećinskim kapelama nad dolinom Zete.',
      es: 'Fundado en el siglo XVII por San Basilio de Ostrog, el Monasterio Superior acoge a visitantes de todas las creencias en capillas excavadas en roca viva.',
      de: 'Im 17. Jahrhundert vom heiligen Basilius gegründet, empfängt das Obere Kloster Ostrog Besucher aller Konfessionen in stillen Felskapellen hoch über dem Zeta-Tal.',
      ru: 'Основанный святым Василием Острожским в XVII веке, Верхний монастырь Острог открыт для гостей всех вероисповеданий в тихих скальных часовнях.',
      zh: '由奥斯特罗格的圣巴西尔建于17世纪的上奥斯特罗格修道院向所有信仰的旅人敞开，岩壁石窟礼拜堂俯瞰壮阔泽塔河谷。',
    },
    recommendedRecIds: ['me-skadar-05', 'me-budva-03'],
  },
];

// ============================================================================
// 2. MONTENEGRO STORIES & CUSTOMS (14 Cards — Tab 1 of Cultural Briefings)
// ============================================================================
export const MONTENEGRO_USEFUL_TIPS: UsefulTip[] = [
  {
    id: 'me-01',
    category: 'Culture',
    title: 'The Philosophy of "Polako"',
    description: 'Across Montenegro’s coast and karst highlands, "Polako" (slowly, unhurriedly) is not laziness—it is a deliberate Mediterranean art of living. Morning espresso on a Kotor stone square or sunset conversation over Vranac is never rushed. Match this rhythm and you will immediately experience warmer, deeper local hospitality.',
    translations: {
      sr: {
        title: 'Filozofija riječi „Polako“',
        description: 'Od bokeljskih pjaceta do planinskih sela, „polako“ u Crnoj Gori nije sporost već umijeće življenja. Jutarnja kafa u Kotoru ili razgovor uz Vranac u zalazak sunca nikada se ne požuruju — prihvatite taj ritam i osjetićete pravu toplinu domaćina.',
      },
      es: {
        title: 'La filosofía del "Polako"',
        description: 'En la costa y las montañas de Montenegro, "Polako" (despacio, sin prisa) es un arte mediterráneo de vivir. Ni el café matutino en Kotor ni una cena al atardecer se apresuran: siga ese compás y recibirá una hospitalidad más cálida.',
      },
      de: {
        title: 'Die Philosophie von „Polako“',
        description: 'Zwischen Adriaküste und Karstbergen bedeutet „Polako“ (gemächlich, ohne Eile) eine bewusste Lebenskunst. Ein Morgenkaffee in Kotor oder ein Abendessen bei Vranac wird niemals gehetzt – wer dieses Tempo annimmt, erlebt echte Herzlichkeit.',
      },
      ru: {
        title: 'Философия «Полако»',
        description: 'От побережья Боки до горных деревень слово «полако» (не спеша) — это искусство жить в моменте. Утренний кофе в Которе или ужин на закате никогда не терпят суеты: примите этот ритм, и Черногория откроется вам с самой тёплой стороны.',
      },
      zh: {
        title: '“Polako”慢生活哲学',
        description: '在黑山的海岸与喀斯特山乡，“Polako”（慢慢来、别着急）并非懈怠，而是一种从容的地中海生活艺术。无论是科托尔石板广场的晨间浓缩咖啡，还是日落时分的弗拉纳茨红酒对谈，从不催促——顺应这份节奏，您会收获最真挚的款待。',
      },
    },
  },
  {
    id: 'me-02',
    category: 'Culture',
    title: 'The Boka Navy & Kolo of St. Tryphon',
    description: 'Founded in 809 AD when sailors brought the relics of St. Tryphon to Kotor, the Boka Navy (Bokeljska mornarica) is the world’s oldest surviving maritime brotherhood. Inscribed on UNESCO’s Intangible Cultural Heritage list, its uniformed captains still perform the ceremonial Kolo dance in Kotor’s cathedral square.',
    translations: {
      sr: {
        title: 'Bokeljska mornarica i Kolo Svetog Tripuna',
        description: 'Osnovana 809. godine, Bokeljska mornarica najstarija je aktivna pomorska bratovština na svijetu i dio UNESCO nematerijalne baštine. Njeni pomorci u svečanim odorama i danas igraju tradicionalno kolo na Trgu Svetog Tripuna u Kotoru.',
      },
      es: {
        title: 'La Marina de Boka y el Kolo de San Trifón',
        description: 'Fundada en el año 809, la Marina de Boka es la hermandad marítima activa más antigua del mundo y Patrimonio Inmaterial de la UNESCO. Sus marineros aún bailan el solemne Kolo frente a la catedral de Kotor.',
      },
      de: {
        title: 'Die Boka-Marine & der Kolo von St. Tryphon',
        description: 'Im Jahr 809 gegründet, ist die Bokeljska mornarica die älteste noch bestehende Seefahrerbruderschaft der Welt und UNESCO-Kulturerbe. Ihre Seeleute tanzen noch heute den zeremoniellen Kolo vor der Kathedrale von Kotor.',
      },
      ru: {
        title: 'Бокельский флот и Коло святого Трифона',
        description: 'Основанный в 809 году Бокельский флот — старейшее действующее морское братство мира под охраной ЮНЕСКО. Его моряки в парадных мундирах до сих пор исполняют торжественный танец коло на площади в Которе.',
      },
      zh: {
        title: '博卡海军兄弟会与圣特里丰圆舞',
        description: '始创于公元809年的博卡海军兄弟会是世界上现存最古老的航海组织，已列入联合国教科文组织非物质文化遗产名录。身着传统礼服的船长们至今仍在科托尔圣特里丰大教堂广场跳起庄严的圆舞。',
      },
    },
  },
  {
    id: 'me-03',
    category: 'Gastronomy',
    title: 'Highland Katun Hospitality',
    description: 'From June to September, northern Montenegrin families ascend to wooden alpine pastures called "katuns" across Durmitor, Sinjajevina, and Bjelasica. Guests are welcomed like extended family with steaming potato-cornmeal kačamak, rich aged skorup cream, mountain herbal tea, and fresh wild bilberries.',
    translations: {
      sr: {
        title: 'Gostoprimstvo planinskih katuna',
        description: 'Od juna do septembra, porodice sa sjevera izdižu na drvene planinske katune Durmitora, Sinjajevine i Bjelasice. Putnike dočekuju kao najbliže uz vruć kačamak sa skorupom, domaće kisjelo mlijeko, planinski čaj i šumske borovnice.',
      },
      es: {
        title: 'Hospitalidad en los katuns de montaña',
        description: 'De junio a septiembre, las familias del norte suben a las aldeas pastoriles de madera (katuns) en Durmitor y Bjelasica, recibiendo a los viajeros con kačamak humeante, crema skorup, té de hierbas y arándanos silvestres.',
      },
      de: {
        title: 'Gastfreundschaft auf den Berg-Katuns',
        description: 'Von Juni bis September ziehen Familien im Norden auf die hölzernen Sommeralmen (Katuns) rund um Durmitor und Bjelasica und bewirten Gäste mit heißem Kačamak, würzigem Skorup, Bergkräutertee und wilden Heidelbeeren.',
      },
      ru: {
        title: 'Гостеприимство горных катунов',
        description: 'С июня по сентябрь семьи севера поднимаются на деревянные пастушьи катуны Дурмитора и Беласицы, встречая гостей горячим качамаком со скорупом, кислым молоком, горным чаем и дикой черникой.',
      },
      zh: {
        title: '高山牧民村（Katun）待客之道',
        description: '每年6月至9月，黑山北部家庭会迁往杜米托尔和别拉西察高山木屋牧场（Katun）。旅人常像家人一样受到款待，品尝热气腾腾的卡查马克、醇厚奶皮、野生山草茶与山间蓝莓。',
      },
    },
  },
  {
    id: 'me-04',
    category: 'Gastronomy',
    title: 'Crmnica Vranac & Loza Welcome',
    description: 'In Montenegro, sharing a small glass of crystal-clear grape brandy (lozova rakija) or deep ruby Vranac wine is the classic gesture of welcome. Always meet eyes when toasting ("Živjeli!") and never rush the glass—local vintners in Crmnica treat every bottle as family history.',
    translations: {
      sr: {
        title: 'Crmnički Vranac i čašica loze dobrodošlice',
        description: 'U Crnoj Gori mala čašica domaće lozovače ili čaša crmničkog Vranca predstavlja tradicionalni znak dobrodošlice. Prilikom nazdravljanja („Živjeli!“) obavezno pogledajte sagovornika u oči i uživajte polako.',
      },
      es: {
        title: 'Bienvenida con Vranac y Loza de Crmnica',
        description: 'Compartir una copita de aguardiente de uva (loza) o vino tinto Vranac es el gesto clásico de bienvenida. Mire siempre a los ojos al brindar ("¡Živjeli!") y saboree sin prisa.',
      },
      de: {
        title: 'Willkommen mit Crmnica-Vranac & Loza',
        description: 'Ein kleines Glas klarer Traubenbrand (Loza) oder rubinroter Vranac ist die klassische Begrüßungsgeste. Schauen Sie beim Anstoßen („Živjeli!“) stets in die Augen und genießen Sie gemächlich.',
      },
      ru: {
        title: 'Приветствие с Вранацем и лозой из Црмницы',
        description: 'Рюмка чистой виноградной лозовачи или бокал рубинового Вранаца — классический знак гостеприимства. При тосте «Живјели!» обязательно смотрите собеседнику в глаза.',
      },
      zh: {
        title: '茨尔姆尼察弗拉纳茨与葡萄白兰地迎客礼',
        description: '在黑山，共饮一小杯清冽葡萄白兰地（Loza）或深红宝石色弗拉纳茨红酒是经典的待客之礼。举杯说“Živjeli!”时务必直视对方眼睛，慢慢品酌。',
      },
    },
  },
  {
    id: 'me-05',
    category: 'Money',
    title: 'Euro (€) Currency & Cash Custom',
    description: 'Montenegro uses the Euro (€) exclusively as its everyday currency—no currency exchange is required if you travel with Euros. Cards are widely accepted in hotels, marinas, and city restaurants, but carry €20–€60 in small notes for family konobas, mountain katuns, national park gates, and wooden boat skippers.',
    translations: {
      sr: {
        title: 'Evro (€) i gotovina u manjim mjestima',
        description: 'Evro (€) je jedina zvanična valuta u Crnoj Gori. Kartice se prihvataju u hotelima, marinama i većini restorana, ali uvijek nosite sitnije novčanice (€5–€20) za porodične konobe, katune, ulaznice u parkove i lokalne barke.',
      },
      es: {
        title: 'Euro (€) y costumbre del efectivo',
        description: 'Montenegro utiliza exclusivamente el Euro (€). Las tarjetas se aceptan en hoteles y marinas, pero conviene llevar billetes pequeños para konobas familiares, katuns, parques nacionales y barcas locales.',
      },
      de: {
        title: 'Euro (€) & Bargeld-Empfehlung',
        description: 'In Montenegro wird ausschließlich mit dem Euro (€) bezahlt. Karten funktionieren in Hotels und Marinas, doch für Familien-Konobas, Berg-Katuns, Nationalparks und Bootsführer sind kleine Scheine unverzichtbar.',
      },
      ru: {
        title: 'Евро (€) и наличные в поездках',
        description: 'В Черногории используется исключительно евро (€). Карты принимают в отелях и маринах, но для семейных коноб, горных катунов, нацпарков и лодочников обязательно держите мелкие купюры.',
      },
      zh: {
        title: '欧元（€）流通与现金习惯',
        description: '黑山通用欧元（€），无需另换货币。酒店、游艇码头与城市餐厅普遍刷卡，但前往家族石屋餐厅（Konoba）、高山牧场、国家公园售票口及木船船夫处请备好小额欧元现金。',
      },
    },
  },
  {
    id: 'me-06',
    category: 'Transport',
    title: 'Boka Bay Ferry & Scenic Passes',
    description: 'Driving around the entire inner Bay of Kotor can take an hour in summer; the 10-minute Kamenari–Lepetane car ferry crosses the Verige Strait continuously day and night (foot passengers cross free, cars ~€5). For mountain drives like Kotor–Lovćen’s 25 switchbacks or Sedlo Pass, start early for calm passing and crisp views.',
    translations: {
      sr: {
        title: 'Trajekt u Boki i planinski putevi',
        description: 'Trajekt Kamenari–Lepetane prelazi tjesnac Verige za 10 minuta tokom cijelog dana i štedi do 45 minuta vožnje oko zaliva (pješaci prelaze besplatno). Za 25 kotorskih serpentina i prevoj Sedlo krenite rano ujutru.',
      },
      es: {
        title: 'Ferry de la bahía de Boka y puertos de montaña',
        description: 'El ferry Kamenari–Lepetane cruza el estrecho de Verige en 10 minutos todo el día (peatones gratis), ahorrando 45 minutos alrededor de la bahía. Para las 25 curvas de Lovćen o el paso Sedlo, salga temprano.',
      },
      de: {
        title: 'Boka-Fähre & Panoramastraßen',
        description: 'Die Autofähre Kamenari–Lepetane quert die Verige-Enge in 10 Minuten rund um die Uhr (Fußgänger gratis) und spart 45 Minuten Umweg. Für die 25 Serpentinen zum Lovćen oder den Sedlo-Pass empfiehlt sich ein früher Start.',
      },
      ru: {
        title: 'Паром через Боку и горные перевалы',
        description: 'Паром Каменари–Лепетане пересекает пролив Вериге за 10 минут круглосуточно (пешеходам бесплатно), экономя 45 минут пути. На 25 серпантинов Ловчена и перевал Седло лучше выезжать утром.',
      },
      zh: {
        title: '博卡湾渡轮与高山景观公路',
        description: '卡梅纳里—莱佩塔内（Kamenari–Lepetane）渡轮全天候10分钟横渡海湾（行人免费），可节省约45分钟环湾车程。驾车挑战洛夫琴25道发卡弯或塞德洛山口建议清晨出发。',
      },
    },
  },
  {
    id: 'me-07',
    category: 'Transport',
    title: 'Licensed Taxis & Coastal Transfers',
    description: 'Montenegro does not operate Uber or Bolt. Use licensed radio taxis with clearly marked roof signs and meters (such as Red Taxi in Kotor/Tivat or Tesla/Halo Taxi in Podgorica), or confirm the fixed Euro fare before boarding—especially from Tivat or Podgorica airports.',
    translations: {
      sr: {
        title: 'Licencirani taksi i primorski transferi',
        description: 'U Crnoj Gori ne rade Uber ni Bolt. Koristite zvanična radio-taksi udruženja sa jasnim cjenovnikom i taksimetrom ili dogovorite fiksnu cijenu u evrima prije polaska, naročito sa aerodroma Tivat i Podgorica.',
      },
      es: {
        title: 'Taxis oficiales y traslados costeros',
        description: 'En Montenegro no operan Uber ni Bolt. Utilice radiotaxis oficiales con taxímetro o acuerde la tarifa fija en euros antes de subir, especialmente desde los aeropuertos de Tivat o Podgorica.',
      },
      de: {
        title: 'Lizenzierte Taxis & Küstentransfers',
        description: 'Uber und Bolt sind in Montenegro nicht aktiv. Nutzen Sie lizenzierte Funktaxis mit Taxameter oder vereinbaren Sie vorab einen festen Euro-Preis – besonders ab den Flughäfen Tivat und Podgorica.',
      },
      ru: {
        title: 'Официальные такси и трансферы',
        description: 'Uber и Bolt в Черногории не работают. Пользуйтесь лицензированным радио-такси по счётчику либо заранее согласовывайте фиксированную цену в евро, особенно из аэропортов Тивата и Подгорицы.',
      },
      zh: {
        title: '正规出租车与海岸接送',
        description: '黑山暂不支持Uber或Bolt。请乘坐带有明确顶灯与计价器的正规电召出租车，或在上车前确认固定欧元车费，尤其在蒂瓦特和波德戈里察机场。',
      },
    },
  },
  {
    id: 'me-08',
    category: 'Connectivity',
    title: 'Tourist SIMs & Non-EU Roaming Alert',
    description: 'Important for EU travelers: Montenegro is outside the EU "Roam Like at Home" zone, so EU mobile plans can trigger steep roaming fees. Pick up a local tourist prepaid SIM or eSIM (Crnogorski Telekom, One, or M:tel) at newsstands or airports—typically €15–€20 for 500GB–1TB of high-speed data.',
    translations: {
      sr: {
        title: 'Turističke SIM kartice i roming upozorenje',
        description: 'Važno za goste iz EU: Crna Gora nije u EU zoni besplatnog rominga. Na kiosku ili aerodromu lako kupite turističku SIM ili eSIM karticu (Telekom, One, M:tel) sa 500 GB–1 TB interneta za oko €15–€20.',
      },
      es: {
        title: 'SIM turística y aviso de roaming fuera de la UE',
        description: 'Importante para viajeros de la UE: Montenegro está fuera del roaming gratuito europeo. Compre una SIM o eSIM turística local (Telekom, One o M:tel) por €15–€20 con 500 GB–1 TB de datos.',
      },
      de: {
        title: 'Touristen-SIM & Nicht-EU-Roaming-Hinweis',
        description: 'Wichtig für EU-Reisende: Montenegro gehört nicht zur EU-Roamingzone. Eine lokale Prepaid-SIM oder eSIM (Telekom, One, M:tel) kostet ca. €15–€20 für 500 GB–1 TB Datenvolumen.',
      },
      ru: {
        title: 'Туристические SIM-карты и роуминг',
        description: 'Черногория не входит в зону бесплатного роуминга ЕС. Туристическую SIM или eSIM (Telekom, One, M:tel) с 500 ГБ–1 ТБ интернета легко купить в киоске или аэропорту за €15–€20.',
      },
      zh: {
        title: '游客SIM卡与非欧盟漫游提醒',
        description: '重要提示：黑山不属于欧盟免费漫游区，使用欧盟手机卡可能产生高额漫游费。建议在机场或报亭购买本地游客SIM/eSIM卡（Telekom、One或M:tel），€15–€20即可享500GB–1TB高速流量。',
      },
    },
  },
  {
    id: 'me-09',
    category: 'Etiquette',
    title: 'Sacred Monastery Etiquette',
    description: 'Active Orthodox sanctuaries such as Ostrog, Reževići, Cetinje, and the island monasteries of Lake Skadar welcome visitors warmly. Cover shoulders and knees, silence phones before entering courtyards, and refrain from flash photography inside frescoed chapels.',
    translations: {
      sr: {
        title: 'Poštovanje pravila u manastirima',
        description: 'Aktivni manastiri poput Ostroga, Reževića, Cetinja i ostrvskih svetinja Skadarskog jezera srdačno primaju goste. Potrebna su pokrivena ramena i kolena, tišina u porti i bez fotografisanja fresaka.',
      },
      es: {
        title: 'Etiqueta en los monasterios',
        description: 'Santuarios activos como Ostrog, Reževići, Cetinje y los islotes de Skadar reciben cordialmente a los viajeros. Cubra hombros y rodillas, silencie el móvil y evite fotografías en las capillas.',
      },
      de: {
        title: 'Etikette in Klöstern',
        description: 'Aktive Klöster wie Ostrog, Reževići, Cetinje und die Inselklöster am Skutarisee heißen Gäste herzlich willkommen. Bitte Schultern und Knie bedecken, Handys stumm schalten und in Freskenkapellen nicht fotografieren.',
      },
      ru: {
        title: 'Этикет в монастырях',
        description: 'Действующие монастыри Острог, Режевичи, Цетине и островные обители Скадарского озера радушно принимают гостей. Закройте плечи и колени, отключите звук телефона и воздержитесь от съёмки фресок.',
      },
      zh: {
        title: '修道院参观礼仪',
        description: '奥斯特罗格、雷热维奇、采蒂涅及斯库台湖岛屿等在役修道院热情欢迎访客。入内请遮盖双肩与膝盖，将手机调至静音，并避免在壁画礼拜堂内拍照。',
      },
    },
  },
  {
    id: 'me-10',
    category: 'Safety',
    title: 'Emergency Numbers & Mountain Safety',
    description: 'Montenegro is welcoming and safe, with 112 as the universal EU-standard emergency number (English-speaking dispatchers). Police is 122, Ambulance 124, Fire 123, and Maritime Rescue 129. For Durmitor or Lovćen hikes, pack a windproof shell—summit temperatures run 12–15°C cooler than the coast.',
    translations: {
      sr: {
        title: 'Hitni brojevi i bezbjednost na planini',
        description: 'Jedinstveni broj za hitne slučajeve je 112 (Policija 122, Vatrogasci 123, Hitna 124, pomoć na moru 129). Za izlete na Durmitor i Lovćen ponesite slojevitu jaknu — na planini je 12–15°C svježije nego na moru.',
      },
      es: {
        title: 'Emergencias y seguridad en montaña',
        description: 'El 112 es el número único de emergencias (Policía 122, Ambulancia 124, Rescate Marítimo 129). Para Durmitor o Lovćen lleve abrigo ligero: en la cima hace 12–15 °C menos que en la costa.',
      },
      de: {
        title: 'Notrufnummern & Bergsicherheit',
        description: '112 ist der landesweite Notruf (Polizei 122, Rettung 124, Seenot 129). Für Durmitor und Lovćen stets eine Windjacke einpacken – oben ist es 12–15 °C kühler als an der Küste.',
      },
      ru: {
        title: 'Экстренные службы и безопасность в горах',
        description: '112 — единый номер экстренных служб (полиция 122, скорая 124, помощь на море 129). На Дурмитор и Ловчен берите ветровку: в горах на 12–15 °C прохладнее, чем на побережье.',
      },
      zh: {
        title: '紧急电话与高山安全',
        description: '112为通用紧急求助电话（警察122、急救124、海上救援129）。前往杜米托尔或洛夫琴山请备防风外套——山顶气温常比海岸低12–15°C。',
      },
    },
  },
  {
    id: 'me-11',
    category: 'Safety',
    title: 'Karst Spring & Coastal Tap Water',
    description: 'In Montenegro’s mountains and inland towns (Žabljak, Kolašin, Cetinje, Podgorica), tap water flows from pure limestone springs and is crisp and drinkable. Along the immediate coast during peak July–August dry weeks, locals often switch to bottled spring water.',
    translations: {
      sr: {
        title: 'Planinska izvorska i primorska voda',
        description: 'U planinskim i kontinentalnim gradovima (Žabljak, Kolašin, Cetinje, Podgorica) voda sa česme je čista kraška izvorska voda. Na primorju tokom vrhunca ljetnje suše mještani često biraju flaširanu izvorsku vodu.',
      },
      es: {
        title: 'Agua de manantial kárstico y costa',
        description: 'En montaña e interior (Žabljak, Cetinje, Podgorica), el agua del grifo procede de puros manantiales kársticos. En plena sequía estival en la costa, los locales prefieren agua embotellada.',
      },
      de: {
        title: 'Karstquellen & Leitungswasser an der Küste',
        description: 'In den Bergen und im Landesinneren (Žabljak, Cetinje, Podgorica) ist das Leitungswasser reines Karstquellwasser. An der Küste greifen Einheimische im trockenen Hochsommer meist zu Flaschenwasser.',
      },
      ru: {
        title: 'Карстовая и прибрежная вода',
        description: 'В горах и центральных городах (Жабляк, Цетине, Подгорица) из крана течёт чистая карстовая вода. На побережье в пик летней засухи местные чаще покупают бутилированную воду.',
      },
      zh: {
        title: '喀斯特山泉水与沿海饮水',
        description: '在黑山山区及内陆城镇（扎布利亚克、采蒂涅、波德戈里察），自来水源自纯净喀斯特泉水，清冽可直饮；盛夏干旱高峰期在沿海城镇建议饮用瓶装矿泉水。',
      },
    },
  },
  {
    id: 'me-12',
    category: 'Etiquette',
    title: 'Konoba & Boat Skipper Tipping',
    description: 'At coastal konobas and restaurants, leaving 10% in Euro cash for warm service is standard and appreciated. In cafés, rounding up to the nearest Euro is customary. For private boat skippers, canyon rafting guides, or full-day drivers, €10–€20 is a gracious thank-you.',
    translations: {
      sr: {
        title: 'Napojnice u konobama i za skipere',
        description: 'U konobama i restoranima 10% u gotovini (EUR) je lijep standard za dobru uslugu, dok se u kafićima račun blago zaokružuje. Za privatne skipere, rafting vodiče i vozače €10–€20 je znak zahvalnosti.',
      },
      es: {
        title: 'Propinas en konobas y patrones de barco',
        description: 'Un 10 % en efectivo (€) en konobas y restaurantes es el estándar por un buen servicio; en cafés basta redondear. Para patrones privados o guías de montaña, €10–€20 es un gesto agradecido.',
      },
      de: {
        title: 'Trinkgeld in Konobas & für Skipper',
        description: 'In Konobas und Restaurants sind ca. 10 % in Euro üblich, in Cafés wird aufgerundet. Für private Bootsführer, Rafting-Guides oder Fahrer gelten €10–€20 als herzliche Anerkennung.',
      },
      ru: {
        title: 'Чаевые в конобах и шкиперам',
        description: 'В конобах и ресторанах принято оставлять около 10 % наличными в евро, в кафе — округлять счёт. Частным шкиперам и горным гидам благодарно оставляют €10–€20.',
      },
      zh: {
        title: '石屋餐厅与船夫小费礼仪',
        description: '在沿海石屋餐厅（Konoba）或正餐厅，10%欧元现金小费是对优质服务的礼貌致谢；咖啡馆凑整即可；包船船夫、漂流向导或全天司机可酌情致赠€10–€20。',
      },
    },
  },
  {
    id: 'me-13',
    category: 'Culture',
    title: '2,200 Years of Bar & Ulcinj Olives',
    description: 'Montenegro’s southern coast around Bar and Valdanos Cove shelters tens of thousands of gnarled ancient olive trees—led by the 2,200-year-old Stara Maslina. Look for cold-pressed local Žutica extra-virgin olive oil at family farms rather than generic supermarket bottles.',
    translations: {
      sr: {
        title: '2.200 godina maslinarstva Bara i Ulcinja',
        description: 'Južna obala oko Bara i uvale Valdanos čuva desetine hiljada drevnih stabala masline, na čelu sa Starom maslinom od preko 2.200 godina. Potražite hladno cijeđeno ulje autohtone sorte Žutica kod lokalnih porodica.',
      },
      es: {
        title: '2.200 años de olivos en Bar y Ulcinj',
        description: 'La costa sur entre Bar y la bahía de Valdanos alberga decenas de miles de olivos milenarios encabezados por Stara Maslina. Busque aceite virgen extra local de la variedad autóctona Žutica.',
      },
      de: {
        title: '2.200 Jahre Olivenkultur in Bar & Ulcinj',
        description: 'Die Südküste rund um Bar und Valdanos beherbergt zehntausende uralte Olivenbäume, angeführt von der 2.200-jährigen Stara Maslina. Achten Sie auf kaltgepresstes Öl der heimischen Sorte Žutica.',
      },
      ru: {
        title: '2 200 лет оливковых рощ Бара и Улциня',
        description: 'Южное побережье вокруг Бара и бухты Валданос хранит десятки тысяч древних олив во главе со Старой маслиной. Ищите масло холодного отжима из автохтонного сорта Жутица у местных фермеров.',
      },
      zh: {
        title: '巴尔与乌尔齐尼的2200年橄榄传统',
        description: '巴尔与瓦尔达诺斯海湾一带分布着数万棵苍劲古橄榄树，以逾2200年树龄的古橄榄树为首。建议在家族庄园寻找本地原生品种Žutica的冷榨特级初榨橄榄油。',
      },
    },
  },
  {
    id: 'me-14',
    category: 'Transport',
    title: 'Pedestrian Old Towns & Smart Parking',
    description: 'Kotor, Perast, Budva Stari Grad, and Ulcinj Citadel are car-free stone sanctuaries. In Perast, non-resident vehicles stop at the east/west entry gates; in Kotor and Budva, arrive before 09:30 or after 18:00 to park effortlessly at municipal waterfront lots (usually €1–€2/hour).',
    translations: {
      sr: {
        title: 'Pješački stari gradovi i pametno parkiranje',
        description: 'Stari gradovi Kotora, Perasta, Budve i Ulcinja zatvoreni su za automobile. U Perastu se parkira na ulaznim rampama, a za Kotor i Budvu najbolje je stići prije 09:30 ili poslije 18:00 na opštinske parkinge.',
      },
      es: {
        title: 'Cascos antiguos peatonales y aparcamiento',
        description: 'Kotor, Perast, Budva y la ciudadela de Ulcinj son peatonales. En Perast el coche queda en las entradas exteriores; en Kotor y Budva conviene llegar antes de las 09:30 o después de las 18:00.',
      },
      de: {
        title: 'Autofreie Altstädte & cleveres Parken',
        description: 'Kotor, Perast, Budva Stari Grad und Ulcinj sind autofreie Zonen. In Perast parkt man an den Zufahrtstoren; für Kotor und Budva lohnt sich die Ankunft vor 09:30 Uhr oder nach 18:00 Uhr.',
      },
      ru: {
        title: 'Пешеходные старые города и парковка',
        description: 'Старые города Котора, Пераста, Будвы и Улциня полностью пешеходные. В Перасте машины оставляют у въезда, а в Котор и Будву удобнее приезжать до 09:30 или после 18:00.',
      },
      zh: {
        title: '步行古城与便捷停车',
        description: '科托尔、佩拉斯特、布德瓦与乌尔齐尼古城均为无车步行区。佩拉斯特需在东西入口外停车；前往科托尔与布德瓦建议上午9:30前或傍晚18:00后抵达市政海滨停车场。',
      },
    },
  },
];

// ============================================================================
// 3. MONTENEGRO LOCAL WISDOM (14 Cards — Tab 3 "Did You Know" of Briefings)
// ============================================================================
export const MONTENEGRO_DID_YOU_KNOW: DidYouKnow[] = [
  {
    id: 'me-fact-01',
    fact: 'Montenegro was the world’s first constitutionally declared Ecological State (Žabljak, 1991).',
    whyItMatters: 'Five national parks and dramatic protected coastlines compress alpine peaks, virgin rainforest, and Adriatic fjords into a compact country you can cross in three hours.',
    translations: {
      sr: {
        fact: 'Crna Gora je 1991. na Žabljaku postala prva država na svijetu koja je Ustavom proglašena ekološkom državom.',
        whyItMatters: 'Pet nacionalnih parkova i zaštićene uvale spajaju planinske vrhove, prašumu i jadranski zaliv na prostoru koji se prelazi za samo tri sata.',
      },
      es: {
        fact: 'Montenegro fue el primer país del mundo en declararse Estado Ecológico en su constitución (Žabljak, 1991).',
        whyItMatters: 'Cinco parques nacionales concentran picos alpinos, bosque primario y costa adriática en un territorio que puede cruzarse en tres horas.',
      },
      de: {
        fact: 'Montenegro erklärte sich 1991 in Žabljak als erstes Land der Welt per Verfassung zum Ökologischen Staat.',
        whyItMatters: 'Fünf Nationalparks vereinen Hochgebirge, Urwald und Adriabuchten auf kleinstem Raum – vom Meer in die Alpen in nur drei Stunden.',
      },
      ru: {
        fact: 'Черногория первой в мире провозгласила себя Экологическим государством в конституции (Жабляк, 1991).',
        whyItMatters: 'Пять национальных парков объединяют альпийские пики, первобытный лес и Адриатику на расстоянии трёх часов езды.',
      },
      zh: {
        fact: '黑山于1991年在扎布利亚克成为世界上首个在宪法中确立的“生态国家”。',
        whyItMatters: '五大国家公园将高山峻岭、原始森林与亚得里亚海湾浓缩在三小时车程之内。',
      },
    },
  },
  {
    id: 'me-fact-02',
    fact: 'The Bay of Kotor is not a glacial fjord, but Europe’s southernmost drowned river canyon (ria).',
    whyItMatters: 'Its steep karst walls drop straight into calm mirror water, creating dramatic microclimates where palm trees grow below snow-dusted limestone crests.',
    translations: {
      sr: {
        fact: 'Boka Kotorska nije glečerski fjord, već najjužniji potopljeni riječni kanjon (rijas) u Evropi.',
        whyItMatters: 'Strme krečnjačke litice spuštaju se pravo u mirno more, stvarajući jedinstvenu mikroklimu gdje palme rastu ispod sniježnih vrhova.',
      },
      es: {
        fact: 'La bahía de Kotor no es un fiordo glaciar, sino el cañón fluvial sumergido (ría) más meridional de Europa.',
        whyItMatters: 'Sus paredes kársticas caen a plomo sobre aguas tranquilas, creando microclimas donde las palmeras conviven bajo cumbres nevadas.',
      },
      de: {
        fact: 'Die Bucht von Kotor ist kein Gletscherfjord, sondern der südlichste ertrunkene Flusscanyon (Ria) Europas.',
        whyItMatters: 'Die steilen Karstwände fallen direkt ins stille Wasser ab und schaffen einzigartige Mikroklimata zwischen Palmen und Berggraten.',
      },
      ru: {
        fact: 'Бока Которская — не ледниковый фьорд, а самый южный в Европе затопленный речной каньон (риас).',
        whyItMatters: 'Отвесные карстовые стены обрываются прямо в тихую воду, создавая микроклимат, где пальмы растут под заснеженными вершинами.',
      },
      zh: {
        fact: '科托尔湾并非冰川峡湾，而是欧洲最南端的沉溺河谷（里亚斯式海湾）。',
        whyItMatters: '陡峭的喀斯特绝壁直插如镜海面，造就了棕榈摇曳于雪峰之下的奇妙微气候。',
      },
    },
  },
  {
    id: 'me-fact-03',
    fact: 'In 1494, the first Cyrillic book in Southeast Europe—Oktoih Prvoglasnik—was printed at Obod near Rijeka Crnojevića.',
    whyItMatters: 'Just forty years after Gutenberg’s Bible, Montenegro’s highland rulers operated one of Europe’s earliest state printing presses.',
    translations: {
      sr: {
        fact: 'Godine 1494. na Obodu kod Rijeke Crnojevića štampan je Oktoih prvoglasnik — prva ćirilična knjiga u Jugoistočnoj Evropi.',
        whyItMatters: 'Samo četrdeset godina poslije Gutenbergove Biblije, Crnojevići su pokrenuli jednu od najranijih državnih štamparija u Evropi.',
      },
      es: {
        fact: 'En 1494 se imprimió en Obod, cerca de Rijeka Crnojevića, el Oktoih Prvoglasnik, el primer libro cirílico del sudeste europeo.',
        whyItMatters: 'Apenas cuarenta años después de Gutenberg, los gobernantes montenegrinos operaban una de las primeras imprentas estatales de Europa.',
      },
      de: {
        fact: '1494 wurde in Obod bei Rijeka Crnojevića mit dem Oktoih Prvoglasnik das erste kyrillische Buch Südosteuropas gedruckt.',
        whyItMatters: 'Nur vierzig Jahre nach Gutenbergs Bibel betrieben Montenegros Herrscher eine der frühesten staatlichen Druckereien Europas.',
      },
      ru: {
        fact: 'В 1494 году на Ободе близ Риеки Црноевича была напечатана первая кириллическая книга Юго-Восточной Европы — «Октоих первогласник».',
        whyItMatters: 'Всего через сорок лет после Библии Гутенберга правители Черногории основали одну из первых государственных типографий Европы.',
      },
      zh: {
        fact: '1494年，东南欧第一部西里尔文印刷书籍《八调圣歌集》在茨尔诺耶维奇河畔的奥博德印制完成。',
        whyItMatters: '在古腾堡圣经问世仅四十年后，黑山统治者便建立了欧洲最早的国家印刷所之一。',
      },
    },
  },
  {
    id: 'me-fact-04',
    fact: 'Montenegro’s ethical compass is summed up by statesman-writer Marko Miljanov: "Junaštvo" is defending yourself from others; "Čojstvo" is defending others from yourself.',
    whyItMatters: 'This centuries-old highland code of restraint and honor still explains why dignity, guest protection, and calm respect matter so deeply to Montenegrins.',
    translations: {
      sr: {
        fact: 'Moralni kompas Crne Gore sažeo je Marko Miljanov: „Junaštvo je braniti sebe od drugoga, a čojstvo braniti drugoga od sebe.“',
        whyItMatters: 'Ovaj vjekovni kodeks časti i uzdržanosti i danas objašnjava zašto su dostojanstvo, zaštita gosta i mirno poštovanje toliko važni u Crnoj Gori.',
      },
      es: {
        fact: 'El código ético montenegrino según Marko Miljanov: la valentía ("Junaštvo") es defenderse de otros; la humanidad ("Čojstvo") es defender a otros de uno mismo.',
        whyItMatters: 'Este principio centenario explica por qué el honor, la hospitalidad y el respeto sereno siguen siendo tan profundos en Montenegro.',
      },
      de: {
        fact: 'Montenegros ethischer Kompass nach Marko Miljanov: „Junaštvo“ schützt dich vor anderen; „Čojstvo“ schützt andere vor dir selbst.',
        whyItMatters: 'Dieser jahrhundertealte Ehrenkodex erklärt bis heute die tiefe Gastfreundschaft, Würde und respektvolle Zurückhaltung der Montenegriner.',
      },
      ru: {
        fact: 'Нравственный кодекс Черногории в словах Марко Милянова: «Юнаштво» — защитить себя от других, а «Чойство» — защитить других от себя.',
        whyItMatters: 'Этот вековой кодекс чести и благородной сдержанности до сих пор определяет уважение к гостю и достоинство в Черногории.',
      },
      zh: {
        fact: '黑山思想家马尔科·米利亚诺夫将民族道德凝练为一句话：“勇毅是保护自己免受他人伤害，而仁义（Čojstvo）是保护他人免受自己伤害。”',
        whyItMatters: '这项流传数百年的高地骑士准则，至今仍塑造着黑山人珍视尊严、护佑来客与克制守礼的品格。',
      },
    },
  },
  {
    id: 'me-fact-05',
    fact: 'Kotor’s Romanesque Cathedral of St. Tryphon was consecrated in 1166—sixty-six years before Notre-Dame de Paris was completed.',
    whyItMatters: 'Inside its pale limestone vaults rest golden ciboria, fresco fragments, and maritime silver offerings from nine centuries of Adriatic seafaring.',
    translations: {
      sr: {
        fact: 'Romanička katedrala Svetog Tripuna u Kotoru osveštana je 1166. godine — starija od pariskog Notr Dama.',
        whyItMatters: 'Unutar njenih kamenih svodova čuvaju se zlatni ciborijum, fragmenti fresaka i pomorski zavjetni darovi iz devet vjekova jadranske plovidbe.',
      },
      es: {
        fact: 'La catedral románica de San Trifón en Kotor fue consagrada en 1166, antes de completarse Notre-Dame de París.',
        whyItMatters: 'Sus bóvedas guardan reliquias de oro y ofrendas marítimas de plata de nueve siglos de navegación adriática.',
      },
      de: {
        fact: 'Die romanische Kathedrale St. Tryphon in Kotor wurde bereits 1166 geweiht – Jahrzehnte vor der Vollendung von Notre-Dame in Paris.',
        whyItMatters: 'Ihre Kalksteingewölbe bergen goldene Ziborien und silberne Votivgaben aus neun Jahrhunderten adriatischer Seefahrt.',
      },
      ru: {
        fact: 'Романский собор Святого Трифона в Которе был освящён в 1166 году — раньше завершения парижского Нотр-Дама.',
        whyItMatters: 'Под его каменными сводами хранятся позолоченный киворий и серебряные дары моряков за девять веков мореплавания.',
      },
      zh: {
        fact: '科托尔罗曼式圣特里丰大教堂落成祝圣于1166年，早于巴黎圣母院完工数十载。',
        whyItMatters: '其石灰岩穹顶下珍藏着九百年来亚得里亚海航海家献上的金银祭器与湿壁画残片。',
      },
    },
  },
  {
    id: 'me-fact-06',
    fact: 'The Tara River Canyon drops 1,300 meters through Durmitor National Park—and its water is pure enough to drink straight from the stream.',
    whyItMatters: 'Fed by over forty mountain karst springs, the Tara earned the poetic name "Tear of Europe" and anchors one of Europe’s cleanest wilderness corridors.',
    translations: {
      sr: {
        fact: 'Kanjon rijeke Tare dubok je 1.300 metara kroz Nacionalni park Durmitor, a njena voda je pitka cijelim tokom.',
        whyItMatters: 'Napajana sa preko četrdeset kraških izvora, Tara s pravom nosi ime „Suza Evrope“ i čuva jedan od najčistijih ekosistema kontinenta.',
      },
      es: {
        fact: 'El cañón del río Tara desciende 1.300 metros en Durmitor y su agua es tan pura que puede beberse directamente del cauce.',
        whyItMatters: 'Alimentado por más de cuarenta manantiales kársticos, se le conoce como la "Lágrima de Europa".',
      },
      de: {
        fact: 'Die Tara-Schlucht fällt im Durmitor 1.300 Meter tief ab – und ihr Wasser besitzt durchgehend Trinkwasserqualität.',
        whyItMatters: 'Gespeist von über vierzig Karstquellen, trägt die Tara zu Recht den Beinamen „Träne Europas“.',
      },
      ru: {
        fact: 'Каньон реки Тара уходит вниз на 1 300 метров в Дурмиторе, а её воду можно пить прямо из потока.',
        whyItMatters: 'Питаемая более чем сорока горными родниками, Тара получила поэтичное имя «Слеза Европы».',
      },
      zh: {
        fact: '穿过杜米托尔国家公园的塔拉河峡谷深达1,300米，河水纯净到可直接掬水而饮。',
        whyItMatters: '由四十余处高山喀斯特清泉汇聚而成的塔拉河，因而赢得“欧洲之泪”的美誉。',
      },
    },
  },
  {
    id: 'me-fact-07',
    fact: 'Perast has only a few hundred residents today, yet its single stone waterfront counts sixteen baroque palaces and nineteen churches.',
    whyItMatters: 'During the 17th and 18th centuries, Perast’s naval academy trained captains for Venice and Russian Tsar Peter the Great.',
    translations: {
      sr: {
        fact: 'Perast danas ima svega nekoliko stotina stanovnika, ali duž jedne kamene obale čuva šesnaest baroknih palata i devetnaest crkava.',
        whyItMatters: 'U XVII i XVIII vijeku pomorska škola u Perastu školovala je kapetane za Veneciju i ruskog cara Petra Velikog.',
      },
      es: {
        fact: 'Perast apenas supera unos pocos cientos de habitantes, pero su ribera de piedra reúne dieciséis palacios barrocos y diecinueve iglesias.',
        whyItMatters: 'En los siglos XVII y XVIII su escuela náutica formó a capitanes para Venecia y para el zar Pedro el Grande.',
      },
      de: {
        fact: 'Perast zählt heute nur wenige hundert Einwohner, besitzt aber sechzehn Barockpaläste und neunzehn Kirchen entlang seiner Uferzeile.',
        whyItMatters: 'Im 17. und 18. Jahrhundert bildete die Seefahrtschule von Perast Kapitäne für Venedig und Zar Peter den Großen aus.',
      },
      ru: {
        fact: 'В Перасте сегодня живёт всего несколько сотен человек, но вдоль его каменной набережной выстроились 16 барочных дворцов и 19 церквей.',
        whyItMatters: 'В XVII–XVIII веках мореходная школа Пераста готовила капитанов для Венеции и русского царя Петра Великого.',
      },
      zh: {
        fact: '佩拉斯特如今仅有数百名常住居民，单是一条石砌海滨长街上却林立着16座巴洛克宫殿与19座教堂。',
        whyItMatters: '17至18世纪，佩拉斯特航海学院曾为威尼斯与俄国彼得大帝培养大批资深船长。',
      },
    },
  },
  {
    id: 'me-fact-08',
    fact: 'Ćemovsko Polje on the edge of Podgorica is Europe’s largest single-parcel vineyard, covering 2,310 continuous hectares.',
    whyItMatters: 'Planted on sun-baked river pebbles with 11 million vines, it showcases Montenegro’s indigenous Vranac and Krstač grapes at dramatic scale.',
    translations: {
      sr: {
        fact: 'Ćemovsko polje na obodu Podgorice najveći je vinograd u jednom kompleksu u Evropi, sa 2.310 neprekidnih hektara.',
        whyItMatters: 'Sa 11 miliona čokota na osunčanom kamenitom tlu, ovaj prostor predstavlja krunu crnogorskog vinogradarstva i sorti Vranac i Krstač.',
      },
      es: {
        fact: 'Ćemovsko Polje, a las afueras de Podgorica, es el mayor viñedo en una sola parcela de Europa, con 2.310 hectáreas continuas.',
        whyItMatters: 'Sus 11 millones de cepas sobre grava soleada celebran a gran escala las variedades autóctonas Vranac y Krstač.',
      },
      de: {
        fact: 'Ćemovsko Polje am Stadtrand von Podgorica ist mit 2.310 zusammenhängenden Hektar der größte Einzellagen-Weinberg Europas.',
        whyItMatters: 'Elf Millionen Rebstöcke auf sonnengewärmtem Kiesboden präsentieren Montenegros autochthone Sorten Vranac und Krstač.',
      },
      ru: {
        fact: 'Чемовско поле на окраине Подгорицы — крупнейший единый виноградник Европы площадью 2 310 гектаров.',
        whyItMatters: 'Одиннадцать миллионов лоз на прогретой солнцем гальке прославляют автохтонные сорта Вранац и Крстач.',
      },
      zh: {
        fact: '波德戈里察近郊的切莫夫斯科原野面积达2,310公顷，是欧洲最大的单一连片葡萄园。',
        whyItMatters: '1100万株葡萄藤扎根于阳光炙烤的鹅卵石土壤之上，大规模展现了黑山本土品种弗拉纳茨与克尔斯塔奇的魅力。',
      },
    },
  },
  {
    id: 'me-fact-09',
    fact: 'In tiny royal Cetinje, twelve major European powers—including France, Britain, Italy, Austria-Hungary, and Russia—built full embassies before World War I.',
    whyItMatters: 'Walking Cetinje’s quiet linden streets today feels like stepping inside an intact miniature diplomatic capital nestled under Mount Lovćen.',
    translations: {
      sr: {
        fact: 'U maloj kraljevskoj prijestonici Cetinju dvanaest evropskih sila — uključujući Francusku, Britaniju, Italiju, Austrougarsku i Rusiju — izgradilo je svoja poslanstva prije Prvog svjetskog rata.',
        whyItMatters: 'Šetnja mirnim cetinjskim ulicama danas djeluje kao ulazak u očuvanu minijaturnu diplomatsku prijestonicu pod Lovćenom.',
      },
      es: {
        fact: 'En la pequeña capital real de Cetinje, doce potencias europeas construyeron embajadas completas antes de la Primera Guerra Mundial.',
        whyItMatters: 'Pasear hoy bajo sus tilos es como recorrer una capital diplomática europea en miniatura al pie del monte Lovćen.',
      },
      de: {
        fact: 'Im kleinen Cetinje errichteten vor dem Ersten Weltkrieg zwölf europäische Mächte repräsentative Gesandtschaften.',
        whyItMatters: 'Ein Spaziergang unter Cetinjers Linden gleicht einer Zeitreise in eine vollständig erhaltene europäische Diplomatenhauptstadt.',
      },
      ru: {
        fact: 'В небольшом королевском Цетине двенадцать европейских держав построили полноценные посольства ещё до Первой мировой войны.',
        whyItMatters: 'Прогулка по его тихим липовым улицам напоминает путешествие по сохранившейся миниатюрной дипломатической столице.',
      },
      zh: {
        fact: '一战前，法、英、意、奥匈、俄等十二个欧洲大国均在袖珍王都采蒂涅修建了正式使馆。',
        whyItMatters: '漫步在如今静谧的椴树街巷间，仿佛走入一座完整保存于洛夫琴山下的微缩外交之都。',
      },
    },
  },
  {
    id: 'me-fact-10',
    fact: 'Ulcinj’s Old Town has stood continuously for over 2,500 years—and local lore links its citadel walls to Spanish author Miguel de Cervantes.',
    whyItMatters: 'Illyrian cyclopean stones, Ottoman baths, and Adriatic maritime legends converge on one dramatic sea cliff.',
    translations: {
      sr: {
        fact: 'Stari grad Ulcinj traje neprekidno preko 2.500 godina, a predanje povezuje njegove zidine i sa slavnim španskim piscem Migelom de Servantesom.',
        whyItMatters: 'Ilirski kiklopski zidovi, osmanski tragovi i jadranske pomorske legende stapaju se na jednoj dramatičnoj litici iznad mora.',
      },
      es: {
        fact: 'El casco antiguo de Ulcinj supera los 2.500 años de historia y la leyenda local vincula sus murallas con Miguel de Cervantes.',
        whyItMatters: 'Piedras ciclópeas ilirias, baños otomanos y leyendas marítimas confluyen en un espectacular acantilado sobre el Adriático.',
      },
      de: {
        fact: 'Die Altstadt von Ulcinj blickt auf über 2.500 Jahre Geschichte zurück – lokale Legenden verbinden ihre Mauern sogar mit Miguel de Cervantes.',
        whyItMatters: 'Illyrisches Mauerwerk, osmanische Baukunst und adriatische Seefahrerlegenden vereinen sich auf einer einzigen Felsklippe.',
      },
      ru: {
        fact: 'Старому городу Улциня более 2 500 лет, а местное предание связывает его крепостные стены с испанским писателем Мигелем де Сервантесом.',
        whyItMatters: 'Иллирийская кладка, османское наследие и морские легенды сходятся на одном впечатляющем утёсе над Адриатикой.',
      },
      zh: {
        fact: '乌尔齐尼古城屹立逾2,500年，当地传说甚至将其海崖城墙与西班牙文豪塞万提斯紧密相连。',
        whyItMatters: '伊利里亚巨石地基、奥斯曼遗风与亚得里亚海传奇齐聚于这一座临海峭壁之上。',
      },
    },
  },
  {
    id: 'me-fact-11',
    fact: 'Biogradska Gora contains trees over 500 years old and up to 45 meters tall, untouched by commercial logging since 1878.',
    whyItMatters: 'It is one of only three surviving virgin temperate rainforests in Europe, offering pure sensory forest bathing around glacial Biogradsko Lake.',
    translations: {
      sr: {
        fact: 'Biogradska gora čuva stabla stara preko 500 godina i visoka do 45 metara, netaknuta sječom još od 1878. godine.',
        whyItMatters: 'Kao jedna od posljednje tri prašume u Evropi, pruža potpuno čulno opuštanje oko glečerskog Biogradskog jezera.',
      },
      es: {
        fact: 'Biogradska Gora alberga árboles de más de 500 años y hasta 45 metros de altura, intactos desde 1878.',
        whyItMatters: 'Es uno de los tres últimos bosques primarios de Europa, un refugio puro alrededor del lago glacial Biogradsko.',
      },
      de: {
        fact: 'In Biogradska Gora wachsen über 500 Jahre alte, bis zu 45 Meter hohe Baumriesen, seit 1878 unberührt.',
        whyItMatters: 'Als einer der letzten drei Urwälder Europas bietet das Schutzgebiet echtes Waldbaden rund um den Biogradsko-See.',
      },
      ru: {
        fact: 'В Биоградской горе растут деревья старше 500 лет и высотой до 45 метров, нетронутые с 1878 года.',
        whyItMatters: 'Один из трёх последних первобытных лесов Европы дарит чистейшую лесную тишину вокруг ледникового Биоградского озера.',
      },
      zh: {
        fact: '比奥格勒山原始森林中矗立着树龄逾500年、高达45米的参天巨木，自1878年起从未遭商业采伐。',
        whyItMatters: '作为欧洲仅存的三大温带原始森林之一，绕冰川湖漫步便是最纯粹的森林疗愈体验。',
      },
    },
  },
  {
    id: 'me-fact-12',
    fact: 'The 25 historic hairpin bends of the Kotor–Lovćen serpentine road were engineered in 1884 to link the Adriatic port to royal Cetinje.',
    whyItMatters: 'Each numbered turn opens a wider aerial panorama across Boka Bay—now also viewable effortlessly from the Kotor–Lovćen panoramic cable car.',
    translations: {
      sr: {
        fact: 'Čuvenih 25 serpentina puta Kotor–Lovćen izgrađeno je 1884. godine kako bi povezalo jadransku luku sa prijestonim Cetinjem.',
        whyItMatters: 'Svaka označena krivina otvara širu panoramu Boke Kotorske, koja se danas može doživjeti i panoramskom žičarom.',
      },
      es: {
        fact: 'Las 25 curvas históricas de la carretera Kotor–Lovćen se construyeron en 1884 para unir el puerto con la capital real Cetinje.',
        whyItMatters: 'Cada curva numerada amplía la panorámica sobre la bahía de Boka, hoy también accesible mediante el teleférico panorámico.',
      },
      de: {
        fact: 'Die 25 historischen Kehren der Kotor–Lovćen-Straße wurden 1884 erbaut, um den Hafen mit der Königsstadt Cetinje zu verbinden.',
        whyItMatters: 'Jede nummerierte Kurve öffnet ein noch weiteres Panorama über die Bucht – heute auch mühelos per Panoramaseilbahn erlebbar.',
      },
      ru: {
        fact: 'Знаменитые 25 поворотов серпантина Котор–Ловчен были построены в 1884 году, чтобы связать адриатический порт со столицей Цетине.',
        whyItMatters: 'Каждый пронумерованный виток открывает новую панораму Боки, доступную сегодня и с панорамной канатной дороги.',
      },
      zh: {
        fact: '科托尔—洛夫琴公路著名的25道发卡弯建于1884年，旨在连接亚得里亚海良港与王都采蒂涅。',
        whyItMatters: '每转过一道编号弯道，科托尔湾的壮丽全貌便更添一分，如今还可搭乘全景缆车轻松饱览。',
      },
    },
  },
  {
    id: 'me-fact-13',
    fact: 'Lake Skadar is the largest freshwater lake in Southern Europe and shifts size dramatically between winter rains and dry summer months.',
    whyItMatters: 'Its karst underwater springs ("oka") stay cool year-round, creating fertile carpets of water lilies, floating chestnut leaves, and over 270 bird species.',
    translations: {
      sr: {
        fact: 'Skadarsko jezero je najveće slatkovodno jezero na Balkanu, čija se površina znatno mijenja između zimskih kiša i ljetnjih mjeseci.',
        whyItMatters: 'Njegovi podvodni kraški izvori („oka“) hrane bogata polja lokvanja i preko 270 vrsta ptica.',
      },
      es: {
        fact: 'El lago Skadar es el mayor lago de agua dulce del sur de Europa y varía notablemente de tamaño entre invierno y verano.',
        whyItMatters: 'Sus manantiales subacuáticos ("oka") nutren alfombras de nenúfares y más de 270 especies de aves.',
      },
      de: {
        fact: 'Der Skutarisee ist der größte Süßwassersee Südeuropas und verändert seine Fläche zwischen Winter und Sommer erheblich.',
        whyItMatters: 'Unterirdische Karstquellen („Oka“) nähren weite Seerosenteppiche und über 270 Vogelarten.',
      },
      ru: {
        fact: 'Скадарское озеро — крупнейшее пресноводное озеро Южной Европы, заметно меняющее площадь от зимы к лету.',
        whyItMatters: 'Подводные карстовые источники («ока») питают ковры водяных лилий и более 270 видов птиц.',
      },
      zh: {
        fact: '斯库台湖是南欧最大的淡水湖，面积随冬雨与夏旱显著伸缩。',
        whyItMatters: '湖底终年清凉的喀斯特暗泉（当地称“湖眼”）滋养着绵延睡莲与逾270种野生鸟类。',
      },
    },
  },
  {
    id: 'me-fact-14',
    fact: 'Stari Bar’s medieval hilltop citadel sits four kilometers inland—deliberately built out of sight of medieval sea raiders.',
    whyItMatters: 'Abandoned after a nineteenth-century gunpowder blast damaged its aqueduct, its silent stone ruins beneath Mount Rumija form Montenegro’s most atmospheric open-air museum.',
    translations: {
      sr: {
        fact: 'Srednjovjekovna tvrđava Stari Bar podignuta je četiri kilometra od mora, namjerno skrivena od nekadašnjih morskih napadača.',
        whyItMatters: 'Napuštena poslije eksplozije barutane i oštećenja akvadukta u XIX vijeku, njene tihe kamene ruševine pod Rumijom čine najposebniji muzej na otvorenom.',
      },
      es: {
        fact: 'La ciudadela medieval de Stari Bar se construyó a cuatro kilómetros tierra adentro para ocultarse de incursiones marítimas.',
        whyItMatters: 'Abandonada en el siglo XIX tras dañarse su acueducto, sus ruinas bajo el monte Rumija forman un museo al aire libre inolvidable.',
      },
      de: {
        fact: 'Die mittelalterliche Zitadelle Stari Bar liegt vier Kilometer landeinwärts – bewusst verborgen vor früheren Seeräubern.',
        whyItMatters: 'Nach der Beschädigung ihres Aquädukts im 19. Jahrhundert verlassen, bilden die stillen Ruinen unter dem Rumija-Gebirge ein magisches Freilichtmuseum.',
      },
      ru: {
        fact: 'Средневековая крепость Старый Бар возведена в четырёх километрах от берега, чтобы скрыться от морских набегов.',
        whyItMatters: 'Покинутая в XIX веке после разрушения акведука, сегодня она стала самым атмосферным музеем под открытым небом у подножия Румии.',
      },
      zh: {
        fact: '巴尔中世纪山顶古城特意修建在距海岸四公里的内陆山脊上，以躲避中世纪海上侵袭。',
        whyItMatters: '19世纪因输水渡槽受损而废弃后，鲁米亚山麓下这片静谧石城遗址成为了黑山最具氛围的露天博物馆。',
      },
    },
  },
];

// ============================================================================
// 4. MONTENEGRO SOCIAL CODES & LOCAL SLANG (6 Cards — Tab 4 SlangCrypt)
// ============================================================================
export const MONTENEGRO_SLANG_TERMS: SlangTerm[] = [
  {
    id: 'polako',
    word: 'Polako',
    cyrillic: 'Полако',
    phonetic: 'poh-LAH-koh',
    meaning: {
      en: 'Slowly / Easy does it / No rush',
      sr: 'Polako / Bez žurbe / Smireno',
      es: 'Despacio / Sin prisa / Con calma',
      de: 'Langsam / Immer mit der Ruhe',
      ru: 'Не спеша / Спокойно / Потихоньку',
      zh: '慢慢来 / 别着急 / 从容淡定',
    },
    nuance: {
      en: 'Montenegro’s golden heartbeat from Kotor to Durmitor. Used to calm stress, savor an espresso, or remind a friend that the Adriatic sunset waits for no schedule.',
      sr: 'Zlatni ritam Crne Gore od Kotora do Durmitora. Koristi se da smiri žurbu, podsjeti na uživanje u kafi i naglasi da sve stiže na vrijeme.',
      es: 'El latido sereno de Montenegro de Kotor a Durmitor. Sirve para disipar prisas, saborear un café y disfrutar el momento.',
      de: 'Der goldene Herzschlag Montenegros von Kotor bis zum Durmitor. Entschleunigt Hektik und erinnert daran, jeden Moment bewusst auszukosten.',
      ru: 'Золотой ритм Черногории от Котора до Дурмитора. Помогает отпустить спешку, насладиться кофе и почувствовать адриатический покой.',
      zh: '从科托尔到杜米托尔的黑山黄金节拍。用来化解焦躁、细品咖啡，提醒朋友亚得里亚海的日落无需赶场。',
    },
    etiquetteTips: {
      en: 'Never snap fingers or rush a konoba waiter. A relaxed smile and "Polako, nema žurbe" earns immediate warmth and often the finest table or house recommendation.',
      sr: 'Nikada ne požurujte konobara u porodičnoj konobi. Miran osmijeh i „Polako, nema žurbe“ uvijek otvaraju najbolju uslugu i srdačnost.',
      es: 'Nunca apresure al camarero en una konoba familiar. Una sonrisa serena y "Polako" le ganarán trato preferente y hospitalidad genuina.',
      de: 'Drängen Sie niemals das Personal in einer Familien-Konoba. Ein entspanntes Lächeln und „Polako“ öffnen Türen und Herzen.',
      ru: 'Не торопите официанта в семейной конобе. Спокойная улыбка и «Полако» мгновенно располагают хозяев к самому тёплому приёму.',
      zh: '在家族石屋餐厅切勿催促服务员。一个淡定的微笑加一句“Polako”，往往能换来最热忱的款待与私藏推荐。',
    },
    example: {
      en: 'Polako, popijmo kafu prvo! (Easy does it, let’s have coffee first!)',
      sr: 'Polako, popijmo kafu prvo! (Bez žurbe, prvo kafa!)',
      es: 'Polako, popijmo kafu prvo! (¡Con calma, tomemos primero un café!)',
      de: 'Polako, popijmo kafu prvo! (Immer mit der Ruhe, trinken wir erst Kaffee!)',
      ru: 'Polako, popijmo kafu prvo! (Не спеша, сначала выпьем кофе!)',
      zh: 'Polako, popijmo kafu prvo!（慢慢来，咱们先喝杯咖啡！）',
    },
  },
  {
    id: 'djesi',
    word: 'Đe si',
    cyrillic: 'Ђе си',
    phonetic: 'JEH-see',
    meaning: {
      en: 'Where are you? / Hey, how’s it going?',
      sr: 'Đe si! (Crnogorski srdačni pozdrav)',
      es: '¿Dónde andas? / ¡Hola, qué tal!',
      de: 'Wo steckst du? / Hey, wie geht’s?',
      ru: 'Где ты? / Привет, как дела?',
      zh: '在哪儿呢？/ 嗨，近来可好？',
    },
    nuance: {
      en: 'The signature Montenegrin Ijekavica greeting heard on every promenade in Budva, Podgorica, and Cetinje. Warm, expressive, and instantly recognizable as authentically local.',
      sr: 'Prepoznatljivi crnogorski pozdrav koji se čuje na svakom koraku od Podgorice i Cetinja do Budve i Kotora — topao, neposredan i iskren.',
      es: 'El saludo montenegrino más característico en Podgorica, Cetinje y la costa: cálido, expresivo e inconfundiblemente local.',
      de: 'Der unverkennbare montenegrinische Gruß auf den Promenaden von Budva, Cetinje und Podgorica – herzlich, direkt und sofort als authentisch erkannt.',
      ru: 'Фирменное черногорское приветствие, звучащее на каждой набережной и площади — тёплое, живое и безошибочно местное.',
      zh: '在布德瓦、波德戈里察和采蒂涅街头随处可闻的黑山招牌问候语，热情鲜活，一开口便自带地道亲切感。',
    },
    etiquetteTips: {
      en: 'Great with friendly boatmen, café regulars, and peers once you have met. For elders or formal first encounters, begin with "Dobar dan" (Good day).',
      sr: 'Savršen za opušten pozdrav sa poznanicima, skiperima i vršnjacima. Za starije osobe ili formalni prvi susret ipak započnite sa „Dobar dan“.',
      es: 'Ideal con conocidos, patrones de barco o en cafés relajados. Con personas mayores o en situaciones formales, comience con "Dobar dan".',
      de: 'Wunderbar unter Bekannten, Skippern und Gleichaltrigen. Bei älteren Menschen oder formellen Begegnungen bleibt „Dobar dan“ der höfliche Einstieg.',
      ru: 'Отлично подходит для дружеского общения со знакомыми, шкиперами и ровесниками. Со старшими или при первой официальной встрече начните с «Добар дан».',
      zh: '适合用于熟识的船夫、咖啡馆邻座或同龄友人；面对长辈或正式初见，请先使用礼貌的“Dobar dan”（您好）。',
    },
    example: {
      en: 'Đe si, prijatelju! (Hey there, my friend!)',
      sr: 'Đe si, prijatelju! (Kako si, dragi prijatelju!)',
      es: 'Đe si, prijatelju! (¡Hola, amigo mío!)',
      de: 'Đe si, prijatelju! (Hey, mein Freund!)',
      ru: 'Đe si, prijatelju! (Привет, друг!)',
      zh: 'Đe si, prijatelju!（嗨，我的朋友！）',
    },
  },
  {
    id: 'zivjeli',
    word: 'Živjeli',
    cyrillic: 'Живјели',
    phonetic: 'ZHEEV-yeh-lee',
    meaning: {
      en: 'Cheers! / May you live long!',
      sr: 'Živjeli! / Nazdravlje! (Crnogorska zdravica)',
      es: '¡Salud! / ¡Larga vida!',
      de: 'Prost! / Auf ein langes Leben!',
      ru: 'Будем здоровы! / За жизнь!',
      zh: '干杯！/ 祝健康长寿！',
    },
    nuance: {
      en: 'Montenegro’s Ijekavica toast raised over Crmnica Vranac, chilled Krstač white, or homemade grape loza. A heartfelt wish for health, family, and good company.',
      sr: 'Tradicionalna crnogorska zdravica uz crmnički Vranac, ohlađeni Krstač ili domaću lozu — iskrena želja za zdravlje, dom i dobro društvo.',
      es: 'El brindis montenegrino clásico al alzar una copa de Vranac, Krstač bien frío o loza artesanal: un deseo sincero de salud y buena compañía.',
      de: 'Der traditionelle montenegrinische Trinkspruch zu Crmnica-Vranac, gekühltem Krstač oder hausgemachtem Loza – ein herzlicher Wunsch auf Gesundheit und Gemeinschaft.',
      ru: 'Традиционный черногорский тост с бокалом Вранаца, Крстача или домашней лозы — искреннее пожелание здоровья и радости.',
      zh: '举起茨尔姆尼察弗拉纳茨红酒、冰镇克尔斯塔奇白葡萄酒或家酿葡萄白兰地时的黑山地道祝酒词，寄托对健康与情谊的诚挚祝福。',
    },
    etiquetteTips: {
      en: 'CRITICAL: Look directly into the eyes of everyone you clink glasses with, and avoid crossing arms over another pair’s toast. Take at least a small sip immediately after toasting.',
      sr: 'VAŽNO: Gledajte pravo u oči svakog sa kim se kucate i ne ukrštajte ruke preko tuđe zdravice. Nakon nazdravljanja uvijek uzmite bar mali gutljaj.',
      es: 'IMPORTANTE: Mire a los ojos al chocar las copas, evite cruzar los brazos con otra pareja y dé al menos un pequeño sorbo tras brindar.',
      de: 'WICHTIG: Beim Anstoßen immer direkt in die Augen blicken, keine Arme überkreuzen und nach dem „Živjeli!“ mindestens einen kleinen Schluck nehmen.',
      ru: 'ВАЖНО: Чокаясь, обязательно смотрите в глаза собеседнику, не перекрещивайте руки и сделайте хотя бы небольшой глоток сразу после тоста.',
      zh: '重要礼仪：碰杯时必须直视对方眼睛，避免与他人手臂交叉，祝酒后请至少小酌一口。',
    },
    example: {
      en: 'Živjeli, u zdravlje! (Cheers, to good health!)',
      sr: 'Živjeli, na zdravlje i sreću!',
      es: 'Živjeli, u zdravlje! (¡Salud y bienestar!)',
      de: 'Živjeli, u zdravlje! (Prost, auf die Gesundheit!)',
      ru: 'Živjeli, u zdravlje! (За здоровье!)',
      zh: 'Živjeli, u zdravlje!（干杯，祝身体健康！）',
    },
  },
  {
    id: 'cojstvo',
    word: 'Čojstvo',
    cyrillic: 'Чојство',
    phonetic: 'CHOY-stvoh',
    meaning: {
      en: 'Humanity / Noble Restraint & Honor',
      sr: 'Čojstvo (Čuvanje dostojanstva drugoga)',
      es: 'Humanidad / Honor y templanza noble',
      de: 'Menschlichkeit / Edle Zurückhaltung & Ehre',
      ru: 'Чойство / Благородная человечность и честь',
      zh: '仁义 / 高贵克制与荣誉感',
    },
    nuance: {
      en: 'Immortalized by 19th-century statesman Marko Miljanov: courage protects yourself from others, while čojstvo protects others from yourself. It is the soul of Montenegrin dignity.',
      sr: 'Riječ koju je ovjekovječio Marko Miljanov: junaštvo brani sebe od drugoga, a čojstvo drugoga od sebe — temelj crnogorskog dostojanstva i gostoljubivosti.',
      es: 'Inmortalizado por Marko Miljanov: la valentía te protege de otros, pero el čojstvo protege a los demás de ti mismo. Es el alma de la dignidad montenegrina.',
      de: 'Geprägt von Marko Miljanov: Mut schützt dich vor anderen, Čojstvo schützt andere vor dir selbst – das Fundament montenegrinischer Würde.',
      ru: 'Увековеченное Марко Миляновым понятие: мужество защищает себя от других, а чойство — других от самого себя. Основа черногорского достоинства.',
      zh: '由19世纪先贤马尔科·米利亚诺夫发扬光大的精神核心：勇毅护己，仁义护人——这是黑山民族尊严与温良待客的灵魂。',
    },
    etiquetteTips: {
      en: 'Respect personal pride and avoid loud confrontation. Calm courtesy, keeping your word, and honoring local hosts will always be met with extraordinary loyalty.',
      sr: 'Poštujte lično dostojanstvo i izbjegavajte glasne rasprave. Mirna kultura, data riječ i poštovanje domaćina u Crnoj Gori uzvraćaju se dubokom odanošću.',
      es: 'Respete el orgullo personal y evite discusiones en voz alta. La cortesía serena y cumplir su palabra siempre reciben una lealtad extraordinaria.',
      de: 'Achten Sie den persönlichen Stolz und vermeiden Sie laute Konfrontationen. Ruhige Höflichkeit und Verlässlichkeit werden mit großer Herzlichkeit belohnt.',
      ru: 'Уважайте личное достоинство и избегайте громких споров. Спокойная вежливость и верность слову всегда встречают глубокое уважение.',
      zh: '尊重当地人的自尊，避免高声争执。温和有礼、言出必行，定会收获黑山人无比真挚的信任与情谊。',
    },
    example: {
      en: 'Čojstvo i junaštvo! (Humanity and courage!)',
      sr: 'Čojstvo i junaštvo — zlatno pravilo Crne Gore.',
      es: 'Čojstvo i junaštvo! (¡Humanidad y coraje!)',
      de: 'Čojstvo i junaštvo! (Menschlichkeit und Mut!)',
      ru: 'Čojstvo i junaštvo! (Человечность и мужество!)',
      zh: 'Čojstvo i junaštvo!（仁义与勇毅！）',
    },
  },
  {
    id: 'dojc',
    word: 'Dojč',
    cyrillic: 'Дојч',
    phonetic: 'DOYCH',
    meaning: {
      en: 'Montenegro’s Iconic Espresso with Warm Milk',
      sr: 'Dojč kafa (Podgorički i primorski ritual kafe)',
      es: 'El icónico café espresso con leche de Montenegro',
      de: 'Montenegros legendärer Espresso mit warmer Milch',
      ru: 'Дойч — легендарный черногорский эспрессо с молоком',
      zh: '黑山标志性的“Dojč”热奶浓缩咖啡',
    },
    nuance: {
      en: 'Named affectionately after the old 1 Deutsche Mark price in the 1990s, ordering a "Dojč" is Montenegro’s cherished social ritual—often stretched effortlessly over two sunlit hours.',
      sr: 'Nazvana po nekadašnjoj cijeni od jedne njemačke marke, „dojč kafa“ postala je omiljeni društveni ritual od Podgorice do obale koji se pije polako i sa uživanjem.',
      es: 'Bautizado así por su antiguo precio de 1 marco alemán en los años 90, pedir un "Dojč" es un ritual social querido que puede alargarse tranquilamente dos horas.',
      de: 'Liebevoll nach dem einstigen Preis von 1 D-Mark in den 1990ern benannt, ist ein „Dojč“ das beliebteste Kaffeeritual des Landes – gern zwei entspannte Stunden lang.',
      ru: 'Названный в честь прежней цены в 1 немецкую марку в 1990-х, «дойч» стал любимым кофейным ритуалом от Подгорицы до моря.',
      zh: '因上世纪90年代售价1德国马克而得名，“点一杯Dojč”是风靡波德戈里察与海岸的社交仪式，常能在阳光下悠闲品谈两小时。',
    },
    etiquetteTips: {
      en: 'Ordering "Jedan dojč, molim" immediately signals insider cultural savvy. Expect a glass of cold water alongside your cup, and never feel pressured to vacate your table.',
      sr: 'Narudžbina „Jedan dojč, molim“ odmah pokazuje da poznajete lokalni duh. Uz kafu uvijek stiže čaša hladne vode i niko vas neće požurivati da ustanete.',
      es: 'Pedir "Jedan dojč, molim" demuestra al instante saber local. Siempre llega con un vaso de agua fría y nadie le apresurará para dejar la mesa.',
      de: 'Mit „Jedan dojč, molim“ zeigen Sie sofort echtes Insider-Gespür. Ein Glas kaltes Wasser gehört immer dazu, und niemand drängt zum Aufbruch.',
      ru: 'Фраза «Један дојч, молим» сразу выдаст в вас знатока местных традиций. К кофе обязательно подадут стакан холодной воды и не станут торопить.',
      zh: '说一句“Jedan dojč, molim”（请来一杯Dojč），立刻尽显行家风范；咖啡必配一杯清水，店家绝不会催促离座。',
    },
    example: {
      en: 'Jedan dojč i čašu vode, molim! (One Dojč coffee and a glass of water, please!)',
      sr: 'Jedan dojč i čašu vode, molim!',
      es: 'Jedan dojč i čašu vode, molim! (¡Un café Dojč y un vaso de agua, por favor!)',
      de: 'Jedan dojč i čašu vode, molim! (Einen Dojč und ein Glas Wasser, bitte!)',
      ru: 'Jedan dojč i čašu vode, molim! (Один дойч и стакан воды, пожалуйста!)',
      zh: 'Jedan dojč i čašu vode, molim!（请来一杯Dojč咖啡和一杯水！）',
    },
  },
  {
    id: 'konoba',
    word: 'Konoba & Račun',
    cyrillic: 'Коноба',
    phonetic: 'koh-NOH-bah',
    meaning: {
      en: 'Traditional Stone Tavern & Generous Hosting',
      sr: 'Konoba i kultura čašćavanja',
      es: 'Taberna tradicional de piedra y generosidad en la mesa',
      de: 'Traditionelle Steintaverne & großzügige Gastkultur',
      ru: 'Коноба — традиционная каменная таверна и щедрость',
      zh: '传统石屋小馆与慷慨待客之道',
    },
    nuance: {
      en: 'A Montenegrin konoba—whether perched on a Boka stone jetty or tucked into Paštrovići hills—is an extension of the host’s home: slow-cooked sač, morning-caught fish, and unhurried conversation.',
      sr: 'Crnogorska konoba — bilo na bokeljskoj ponti ili u brdima Paštrovića — produžetak je domaćinove kuće: jela ispod sača, svježa riba i topao razgovor bez žurbe.',
      es: 'Una konoba montenegrina —en un muelle de Boka o en las colinas de Paštrovići— es una extensión del hogar: cocina a fuego lento bajo sač y pescado del día.',
      de: 'Eine montenegrinische Konoba – ob am Steg in der Boka oder in den Hügeln von Paštrovići – ist das Wohnzimmer der Gastgeber: Sač aus der Glut, frischer Fisch und lange Gespräche.',
      ru: 'Черногорская коноба — на каменном причале Боки или в холмах Паштровичей — продолжение дома хозяев: блюда под сачем, свежая рыба и душевные беседы.',
      zh: '无论是科托尔湾石码头畔，还是帕什特罗维奇山间，黑山石屋小馆（Konoba）如同主人家客厅的延伸：炭火慢焖Sač、清晨海鱼与悠长畅谈。',
    },
    etiquetteTips: {
      en: 'Ask what came off the morning boat or out of the ember hearth today. When asking for the check ("Račun, molim"), avoid splitting bills down to the last cent—locals graciously trade rounds.',
      sr: 'Pitajte domaćina šta je danas svježe iz mora ili ispod sača. Kad tražite račun („Račun, molim“), izbjegavajte sitno dijeljenje ceha u cent — domaćini rado časte naizmjenično.',
      es: 'Pregunte por la pesca del día o el asado bajo sač. Al pedir "Račun, molim", evite dividir la cuenta al céntimo; entre amigos se alternan invitaciones.',
      de: 'Fragen Sie nach dem Tagesfang oder dem Gericht unter der Eisenglocke (Sač). Bei „Račun, molim“ verzichtet man auf Cent-genaues Teilen – man lädt einander großzügig abwechselnd ein.',
      ru: 'Спросите, что сегодня свежее из улова или из-под сача. Прося «Рачун, молим», не делите счёт до цента — здесь принято угощать друг друга по очереди.',
      zh: '点单时不妨询问今日鲜渔获或炭火焖锅；结账说“Račun, molim”时切忌精算到分角，朋友间轮流请客更显风度。',
    },
    example: {
      en: 'Sve je bilo predivno — račun, molim! (Everything was wonderful — the bill, please!)',
      sr: 'Sve je bilo predivno — račun, molim!',
      es: 'Sve je bilo predivno — račun, molim! (¡Todo estuvo delicioso — la cuenta, por favor!)',
      de: 'Sve je bilo predivno — račun, molim! (Alles war wunderbar – die Rechnung, bitte!)',
      ru: 'Sve je bilo predivno — račun, molim! (Всё было великолепно — счёт, пожалуйста!)',
      zh: 'Sve je bilo predivno — račun, molim!（一切都很美味——请结账！）',
    },
  },
];

// ============================================================================
// 5. MONTENEGRO SEASONAL HIGHLIGHTS (HomeScreen Carousel — 100% ME Media & IDs)
// ============================================================================
export type CalendarSeasonalSetting =
  | 'indoor_coastal'
  | 'coastal_spring'
  | 'alpine_coastal'
  | 'coastal_autumn';

export interface MontenegroMonthlyCalendarCard {
  id: string;
  monthIndex: number;
  setting: CalendarSeasonalSetting;
  title: string;
  subtitle: string;
  image: string;
  highlights: Array<{ label: string; linkId: string }>;
  mood: string;
  translations: Record<
    'sr' | 'es' | 'de' | 'ru' | 'zh',
    { title: string; subtitle: string; mood: string }
  >;
}

export const MONTENEGRO_SEASONAL_TIPS: MontenegroMonthlyCalendarCard[] = [
  {
    id: 'me-january',
    monthIndex: 0,
    setting: 'indoor_coastal',
    title: 'JANUARY 2027',
    subtitle: 'INDOOR WINE VAULTS & MILD COAST',
    image: '/assets/countries/montenegro/me-skadar-04.jpg',
    highlights: [
      { label: 'Budva New Year', linkId: 'me-budva-02' },
      { label: 'Šipčanik Wine Vault', linkId: 'me-skadar-04' },
      { label: 'Porto Winter Lounge', linkId: 'me-boka-05' },
      { label: 'Cetinje Museums', linkId: 'me-lovcen-02' },
      { label: 'Paštrovići Sač', linkId: 'me-budva-04' },
      { label: 'Njeguši Smokehouse', linkId: 'me-lovcen-03' },
      { label: 'Crmnica Cellars', linkId: 'me-skadar-02' },
      { label: 'Ostrog Sanctuary', linkId: 'me-skadar-05' },
    ],
    mood: 'Cozy 17°C underground wine vault, fireplace konobas, mild Adriatic sun',
    translations: {
      sr: { title: 'JANUAR 2027', subtitle: 'ZIMSKI PODRUMI I BLAGO PRIMORJE', mood: 'Topli kameni podrumi, konobe uz ognjište i mirno sunčano primorje' },
      es: { title: 'ENERO 2027', subtitle: 'BODEGAS SUBTERRÁNEAS Y COSTA SUAVE', mood: 'Cava a 17 °C, konobas con chimenea y sol suave en el Adriático' },
      de: { title: 'JANUAR 2027', subtitle: 'WEINKELLER & MILDE ADRIAKÜSTE', mood: 'Warme Steinkeller, gemütliche Konobas und milde Küstensonne' },
      ru: { title: 'ЯНВАРЬ 2027', subtitle: 'ВИННЫЕ ПОГРЕБА И МЯГКОЕ ПОБЕРЕЖЬЕ', mood: 'Уютные погреба 17 °C, конобы у камина и мягкое солнце Адриатики' },
      zh: { title: '2027年1月', subtitle: '室内酒窖与暖冬海岸慢旅', mood: '17℃恒温地下酒窖、壁炉石屋餐馆与温和晴朗的亚得里亚海冬日' },
    },
  },
  {
    id: 'me-february',
    monthIndex: 1,
    setting: 'indoor_coastal',
    title: 'FEBRUARY 2027',
    subtitle: 'MIMOSA FESTIVAL & INDOOR HERITAGE',
    image: '/assets/countries/montenegro/me-boka-01.jpg',
    highlights: [
      { label: 'Mimosa Festival', linkId: 'me-boka-01' },
      { label: 'Kotor Winter Carnival', linkId: 'me-boka-05' },
      { label: 'St. Tryphon Day', linkId: 'me-boka-01' },
      { label: 'Ljuta Konoba Table', linkId: 'me-boka-03' },
      { label: 'Cetinje Royal Palaces', linkId: 'me-lovcen-02' },
      { label: 'Njeguši Smokehouse', linkId: 'me-lovcen-03' },
      { label: 'Crmnica Vranac', linkId: 'me-skadar-02' },
      { label: 'Reževići Monastery', linkId: 'me-budva-03' },
    ],
    mood: 'Golden mimosa blossoms, sheltered Venetian halls, cozy Boka taverns',
    translations: {
      sr: { title: 'FEBRUAR 2027', subtitle: 'PRAZNIK MIMOZE I BOKELJSKA BAŠTINA', mood: 'Zlatna mimoza, zaštićene palate, muzeji i tople bokeljske konobe' },
      es: { title: 'FEBRERO 2027', subtitle: 'FESTIVAL DE LA MIMOSA Y PATRIMONIO', mood: 'Mimosas doradas, palacios venecianos y acogedoras konobas' },
      de: { title: 'FEBRUAR 2027', subtitle: 'MIMOSENFEST & KULTUR IN DER BUCHT', mood: 'Goldene Mimosenblüten, venezianische Paläste und warme Konobas' },
      ru: { title: 'ФЕВРАЛЬ 2027', subtitle: 'ФЕСТИВАЛЬ МИМОЗЫ И ЗАЛЫ БОКИ', mood: 'Золотая мимоза, венецианские дворцы и уютные таверны Боки' },
      zh: { title: '2027年2月', subtitle: '含羞草节与博卡湾室内人文', mood: '金黄含羞草盛放、威尼斯宫殿博物馆与避风海湾餐馆' },
    },
  },
  {
    id: 'me-march',
    monthIndex: 2,
    setting: 'coastal_spring',
    title: 'MARCH 2027',
    subtitle: 'CAMELLIA DAYS & SOUTHERN COAST',
    image: '/assets/countries/montenegro/me-lovcen-02.jpg',
    highlights: [
      { label: 'Camellia Days Boka', linkId: 'me-boka-01' },
      { label: 'Cetinje Embassies', linkId: 'me-lovcen-02' },
      { label: 'Stari Bar Heritage', linkId: 'me-ulcinj-01' },
      { label: 'Reževići Cliff Chapel', linkId: 'me-budva-03' },
      { label: 'Miločer Pine Walk', linkId: 'me-budva-01' },
      { label: 'Ulcinj Old Citadel', linkId: 'me-ulcinj-02' },
      { label: 'Ulcinj Salina Birds', linkId: 'me-ulcinj-04' },
      { label: 'Budva Citadel', linkId: 'me-budva-02' },
    ],
    mood: 'Early coastal bloom, royal museum avenues, sunlit southern stone towns',
    translations: {
      sr: { title: 'MART 2027', subtitle: 'DANI KAMELIJE I JUŽNO PRIMORJE', mood: 'Prvi primorski cvat, cetinjski muzeji i sunčani stari gradovi' },
      es: { title: 'MARZO 2027', subtitle: 'DÍAS DE LA CAMELIA Y COSTA SUR', mood: 'Floración costera temprana, museos reales y pueblos soleados' },
      de: { title: 'MÄRZ 2027', subtitle: 'KAMELIENTAGE & SONNIGE SÜDKÜSTE', mood: 'Frühe Küstenblüte, Museen in Cetinje und sonnige Steinstädte' },
      ru: { title: 'МАРТ 2027', subtitle: 'ДНИ КАМЕЛИИ И ЮЖНОЕ ПОБЕРЕЖЬЕ', mood: 'Раннее цветение побережья, музеи Цетинье и солнечные крепости' },
      zh: { title: '2027年3月', subtitle: '山茶花节与南部暖春海岸', mood: '海岸初春花开、王室古都博物馆与阳光石城漫步' },
    },
  },
  {
    id: 'me-april',
    monthIndex: 3,
    setting: 'coastal_spring',
    title: 'APRIL 2027',
    subtitle: 'PELICAN LAGOONS & KARST CAVES',
    image: '/assets/countries/montenegro/me-skadar-03.jpg',
    highlights: [
      { label: 'Skadar Pelican Cruise', linkId: 'me-skadar-03' },
      { label: 'Pavlova Strana Boat', linkId: 'me-skadar-01' },
      { label: 'Ulcinj Flamingos', linkId: 'me-ulcinj-04' },
      { label: 'San Giovanni Dawn', linkId: 'me-boka-02' },
      { label: 'Lipa Karst Cave', linkId: 'me-lovcen-05' },
      { label: 'Ada Bojana Fish', linkId: 'me-ulcinj-03' },
      { label: 'Petrovac Red Cliffs', linkId: 'me-budva-05' },
      { label: 'Valdanos Olive Cove', linkId: 'me-ulcinj-05' },
    ],
    mood: 'Emerald lowland wetlands, caves reopen, wild sage along warm coastal trails',
    translations: {
      sr: { title: 'APRIL 2027', subtitle: 'LAGUNE PELIKANA I LIPSKA PEĆINA', mood: 'Smaragdna jezera, otvaranje pećina i miris divlje žalfije uz more' },
      es: { title: 'ABRIL 2027', subtitle: 'LAGUNAS DE PELÍCANOS Y CUEVA LIPA', mood: 'Humedales esmeralda, cuevas abiertas y senderos costeros templados' },
      de: { title: 'APRIL 2027', subtitle: 'PELIKAN-LAGUNEN & LIPA-HÖHLE', mood: 'Smaragdgrüne Seen, geöffnete Höhlen und milde Küstenpfade' },
      ru: { title: 'АПРЕЛЬ 2027', subtitle: 'ЛАГУНЫ ПЕЛИКАНОВ И ПЕЩЕРА ЛИПА', mood: 'Изумрудные лагуны, открытие пещер и тёплые прибрежные тропы' },
      zh: { title: '2027年4月', subtitle: '鹈鹕湿地游船与喀斯特溶洞季', mood: '翡翠湖泽春水、溶洞重新开放与温和海岸野花步道' },
    },
  },
  {
    id: 'me-may',
    monthIndex: 4,
    setting: 'alpine_coastal',
    title: 'MAY 2027',
    subtitle: 'MOUNTAIN SEASON OPENS · MAY–SEP',
    image: '/assets/countries/montenegro/me-durmitor-02.jpg',
    highlights: [
      { label: 'Tara Spring Rafting', linkId: 'me-durmitor-02' },
      { label: 'Black Lake Circuit', linkId: 'me-durmitor-01' },
      { label: 'Biogradska Forest', linkId: 'me-durmitor-04' },
      { label: 'Lovćen Cable Car', linkId: 'me-lovcen-04' },
      { label: 'Njegoš Peak Views', linkId: 'me-lovcen-01' },
      { label: 'Budva Spring Carnival', linkId: 'me-budva-02' },
      { label: 'Perast Rooster Fest', linkId: 'me-boka-01' },
      { label: 'Rijeka Crnojevića', linkId: 'me-skadar-01' },
    ],
    mood: 'Alpine trails & canyons reopen for May–Sep, snowmelt rapids, coastal warmth',
    translations: {
      sr: { title: 'MAJ 2027', subtitle: 'OTVARANJE PLANINSKE SEZONE · MAJ–SEP', mood: 'Planinske staze i kanjoni se otvaraju, bukovi Tare i toplo more' },
      es: { title: 'MAYO 2027', subtitle: 'APERTURA ALPINA · MAYO–SEPTIEMBRE', mood: 'Se abren los senderos alpinos y cañones, rápidos del Tara y sol costero' },
      de: { title: 'MAI 2027', subtitle: 'BERGSAISON STARTET · MAI–SEP', mood: 'Alpine Pfade und Schluchten öffnen, Tara-Rafting und warme Küste' },
      ru: { title: 'МАЙ 2027', subtitle: 'ОТКРЫТИЕ ГОРНОГО СЕЗОНА · МАЙ–СЕН', mood: 'Открытие горных маршрутов и каньонов, рафтинг на Таре и тёплое море' },
      zh: { title: '2027年5月', subtitle: '高山季开启（5月至9月）与塔拉河激流', mood: '高山与峡谷步道正式开放、春融激流漂流与温暖海岸' },
    },
  },
  {
    id: 'me-june',
    monthIndex: 5,
    setting: 'alpine_coastal',
    title: 'JUNE 2027',
    subtitle: 'HIGH PASSES OPEN & BOKA REGATTAS',
    image: '/assets/countries/montenegro/me-boka-05.jpg',
    highlights: [
      { label: 'Sedlo Pass Opens', linkId: 'me-durmitor-03' },
      { label: 'Durmitor Katun Table', linkId: 'me-durmitor-05' },
      { label: 'Blue Cave Kayak', linkId: 'me-boka-04' },
      { label: 'Porto Yacht Regattas', linkId: 'me-boka-05' },
      { label: 'Boka Navy Day', linkId: 'me-boka-01' },
      { label: 'Budva Theatre City', linkId: 'me-budva-02' },
      { label: 'Sveti Stefan Coves', linkId: 'me-budva-01' },
      { label: 'Ljuta Shellfish Boat', linkId: 'me-boka-03' },
    ],
    mood: 'High-alpine Sedlo Pass & summer katuns open, white sails on turquoise sea',
    translations: {
      sr: { title: 'JUN 2027', subtitle: 'OTVARANJE SEDLA I BOKELJSKE REGATE', mood: 'Otvoren prevoj Sedlo i katuni, bijela jedra i tirkizne uvale' },
      es: { title: 'JUNIO 2027', subtitle: 'PASO SEDLO ABIERTO Y REGATAS EN BOKA', mood: 'Paso alpino Sedlo y katuns abiertos, velas blancas y calas turquesa' },
      de: { title: 'JUNI 2027', subtitle: 'SEDLO-PASS OFFEN & BOKA-REGATTEN', mood: 'Sedlo-Pass und Bergkatuns geöffnet, weiße Segel und türkises Meer' },
      ru: { title: 'ИЮНЬ 2027', subtitle: 'ОТКРЫТИЕ ПЕРЕВАЛА СЕДЛО И РЕГАТЫ', mood: 'Открыты перевал Седло и катуны, белые паруса и бирюзовые бухты' },
      zh: { title: '2027年6月', subtitle: '塞德洛高山垭口开放与博卡湾帆船赛', mood: '高海拔垭口与夏日牧场开放、海湾白帆与碧蓝海洞皮划艇' },
    },
  },
  {
    id: 'me-july',
    monthIndex: 6,
    setting: 'alpine_coastal',
    title: 'JULY 2027',
    subtitle: 'FAŠINADA, KOTORART & PEAK SUMMER',
    image: '/assets/countries/montenegro/me-budva-01.jpg',
    highlights: [
      { label: 'Fašinada Perast', linkId: 'me-boka-01' },
      { label: 'KotorArt Festival', linkId: 'me-boka-02' },
      { label: 'Budva Grad Teatar', linkId: 'me-budva-02' },
      { label: 'Durmitor Ring Drive', linkId: 'me-durmitor-03' },
      { label: 'Tara Canyon Rafting', linkId: 'me-durmitor-02' },
      { label: 'Luštica Blue Cave', linkId: 'me-boka-04' },
      { label: 'Sveti Stefan Sunset', linkId: 'me-budva-01' },
      { label: 'Ada Bojana Sunset', linkId: 'me-ulcinj-03' },
    ],
    mood: 'Candlelit Perast boats, warm sea coves, cool mountain escapes above 1,500m',
    translations: {
      sr: { title: 'JUL 2027', subtitle: 'FAŠINADA, KOTORART I VRHUNAC LJETA', mood: 'Barke Perasta u suton, toplo more i svježina visokih planina' },
      es: { title: 'JULIO 2027', subtitle: 'FAŠINADA, KOTORART Y PLENO VERANO', mood: 'Barcas en Perast, calas cálidas y refugio fresco en las cumbres' },
      de: { title: 'JULI 2027', subtitle: 'FAŠINADA, KOTORART & HOCHSOMMER', mood: 'Festliche Boote in Perast, warme Buchten und kühle Bergluft' },
      ru: { title: 'ИЮЛЬ 2027', subtitle: 'ФАШИНАДА, KOTORART И РАЗГАР ЛЕТА', mood: 'Лодки Пераста на закате, тёплое море и прохлада высокогорья' },
      zh: { title: '2027年7月', subtitle: '佩拉斯特投石节、科托尔艺术节与盛夏山海', mood: '佩拉斯特暮色船队、温暖海湾与海拔千五百米清凉高山' },
    },
  },
  {
    id: 'me-august',
    monthIndex: 7,
    setting: 'alpine_coastal',
    title: 'AUGUST 2027',
    subtitle: 'BOKA NIGHT & ALPINE COOL REFUGE',
    image: '/assets/countries/montenegro/me-durmitor-03.jpg',
    highlights: [
      { label: 'Bokeljska Noć', linkId: 'me-boka-02' },
      { label: 'Petrovac Night Fest', linkId: 'me-budva-05' },
      { label: 'Black Lake Cool Air', linkId: 'me-durmitor-01' },
      { label: 'Durmitor Katun Feast', linkId: 'me-durmitor-05' },
      { label: 'Biogradska Shade', linkId: 'me-durmitor-04' },
      { label: 'Lovćen Sunset Peak', linkId: 'me-lovcen-01' },
      { label: 'Lovćen Cable Car', linkId: 'me-lovcen-04' },
      { label: 'Ulcinj Cliff Evenings', linkId: 'me-ulcinj-02' },
    ],
    mood: 'Illuminated bay parades by night, crisp alpine forest air by day',
    translations: {
      sr: { title: 'AVGUST 2027', subtitle: 'BOKELJSKA NOĆ I PLANINSKO OSVJEŽENJE', mood: 'Osvijetljene barke noću i svjež planinski vazduh Durmitora danju' },
      es: { title: 'AGOSTO 2027', subtitle: 'NOCHE DE BOKA Y REFUGIO ALPINO', mood: 'Desfile de barcos iluminados de noche y frescura alpina de día' },
      de: { title: 'AUGUST 2027', subtitle: 'BOKA-NACHT & ALPINE SOMMERFRISCHE', mood: 'Leuchtende Bootsparaden nachts und kühle Waldluft in den Bergen' },
      ru: { title: 'АВГУСТ 2027', subtitle: 'БОКЕЛЬСКАЯ НОЧЬ И ГОРНАЯ ПРОХЛАДА', mood: 'Парад огней на воде ночью и свежий воздух Дурмитора днём' },
      zh: { title: '2027年8月', subtitle: '博卡之夜灯船巡游与高山避暑', mood: '海湾华灯巡游之夜与杜米托尔、洛夫琴高山清凉避暑' },
    },
  },
  {
    id: 'me-september',
    monthIndex: 8,
    setting: 'alpine_coastal',
    title: 'SEPTEMBER 2027',
    subtitle: 'FINAL ALPINE MONTH & VRANAC HARVEST',
    image: '/assets/countries/montenegro/me-durmitor-04.jpg',
    highlights: [
      { label: 'Biogradska Early Gold', linkId: 'me-durmitor-04' },
      { label: 'Durmitor Last Pass', linkId: 'me-durmitor-03' },
      { label: 'Lovćen Clear Views', linkId: 'me-lovcen-04' },
      { label: 'Crmnica Vintage', linkId: 'me-skadar-02' },
      { label: 'Šipčanik Harvest', linkId: 'me-skadar-04' },
      { label: 'Lake Skadar Cruise', linkId: 'me-skadar-03' },
      { label: 'Reževići Coast', linkId: 'me-budva-03' },
      { label: 'Petrovac Katič Sunset', linkId: 'me-budva-05' },
    ],
    mood: 'Last clear weeks for alpine peaks, ruby Vranac harvest, velvet-warm sea',
    translations: {
      sr: { title: 'SEPTEMBAR 2027', subtitle: 'ZAVRŠNICA PLANINA I BERBA VRANCA', mood: 'Posljednje sedmice za visoke planine, berba u Crmnici i toplo more' },
      es: { title: 'SEPTIEMBRE 2027', subtitle: 'ÚLTIMO MES ALPINO Y VENDIMIA VRANAC', mood: 'Últimas semanas claras en montaña, vendimia en Crmnica y mar tibio' },
      de: { title: 'SEPTEMBER 2027', subtitle: 'LETZTER BERGMONAT & VRANAC-LESE', mood: 'Letzte klare Wochen in den Bergen, Weinlese und samtwarmes Meer' },
      ru: { title: 'СЕНТЯБРЬ 2027', subtitle: 'ФИНАЛ ГОРНОГО СЕЗОНА И СБОР ВРАНАЦА', mood: 'Последние ясные недели в горах, сбор винограда и бархатное море' },
      zh: { title: '2027年9月', subtitle: '高山季收官与弗拉纳茨葡萄丰收', mood: '高山徒步与垭口最后黄金窗口、茨尔姆尼察采摘与暖海夕阳' },
    },
  },
  {
    id: 'me-october',
    monthIndex: 9,
    setting: 'coastal_autumn',
    title: 'OCTOBER 2027',
    subtitle: 'COASTAL AUTUMN, WINE & KARST CAVES',
    image: '/assets/countries/montenegro/me-skadar-02.jpg',
    highlights: [
      { label: 'Day of Širun Budva', linkId: 'me-budva-02' },
      { label: 'Pavlova Strana Mist', linkId: 'me-skadar-01' },
      { label: 'Lipa Karst Cave', linkId: 'me-lovcen-05' },
      { label: 'Crmnica Wine Cellars', linkId: 'me-skadar-02' },
      { label: 'Njeguši Smokehouse', linkId: 'me-lovcen-03' },
      { label: 'Ulcinj Flamingos', linkId: 'me-ulcinj-04' },
      { label: 'San Giovanni Walk', linkId: 'me-boka-02' },
      { label: 'Cetinje Autumn', linkId: 'me-lovcen-02' },
    ],
    mood: 'Mild lowlands & coastal fish feasts, cave tours, stone wine cellars',
    translations: {
      sr: { title: 'OKTOBAR 2027', subtitle: 'PRIMORSKA JESEN, VINO I PEĆINE', mood: 'Blaga jesen na obali i jezeru, riblja fešta i kameni podrumi' },
      es: { title: 'OCTUBRE 2027', subtitle: 'OTOÑO COSTERO, VINO Y CUEVAS', mood: 'Llanuras templadas, fiesta del širun, cuevas y bodegas de piedra' },
      de: { title: 'OKTOBER 2027', subtitle: 'KÜSTENHERBST, WEIN & HÖHLEN', mood: 'Milde Küste und Täler, Širun-Fischfest, Höhlen und Weinkeller' },
      ru: { title: 'ОКТЯБРЬ 2027', subtitle: 'ОСЕНЬ НА ПОБЕРЕЖЬЕ, ВИНО И ПЕЩЕРЫ', mood: 'Мягкая осень у моря и озера, день шируна и каменные винодельни' },
      zh: { title: '2027年10月', subtitle: '暖秋海岸、石窖美酒与溶洞探索', mood: '温和低地与海岸海鱼节、溶洞导览与醇香石砌酒庄' },
    },
  },
  {
    id: 'me-november',
    monthIndex: 10,
    setting: 'indoor_coastal',
    title: 'NOVEMBER 2027',
    subtitle: 'OLIVE HARVEST & INDOOR SANCTUARIES',
    image: '/assets/countries/montenegro/me-ulcinj-01.jpg',
    highlights: [
      { label: 'Maslinijada Stari Bar', linkId: 'me-ulcinj-01' },
      { label: 'Valdanos Olive Press', linkId: 'me-ulcinj-05' },
      { label: 'Luštica Olive Mills', linkId: 'me-boka-04' },
      { label: 'Šipčanik Wine Vault', linkId: 'me-skadar-04' },
      { label: 'Ostrog Cliff Sanctuary', linkId: 'me-skadar-05' },
      { label: 'Paštrovići Konoba', linkId: 'me-budva-04' },
      { label: 'Reževići Monastery', linkId: 'me-budva-03' },
      { label: 'Ulcinj Old Citadel', linkId: 'me-ulcinj-02' },
    ],
    mood: 'Fresh cold-pressed olive oil, sheltered monasteries, indoor cellar tastings',
    translations: {
      sr: { title: 'NOVEMBAR 2027', subtitle: 'BERBA MASLINA I TOPLA UTOČIŠTA', mood: 'Mlado maslinovo ulje, mirni manastiri i degustacije u podrumima' },
      es: { title: 'NOVIEMBRE 2027', subtitle: 'COSECHA DE OLIVA Y REFUGIOS INTERIORES', mood: 'Aceite nuevo prensado en frío, monasterios y catas bajo techo' },
      de: { title: 'NOVEMBER 2027', subtitle: 'OLIVENERNTE & INDOOR-KULTUR', mood: 'Frisches Olivenöl, stille Klöster und Kellerverkostungen' },
      ru: { title: 'НОЯБРЬ 2027', subtitle: 'СБОР ОЛИВОК И УЮТНЫЕ СВЯТЫНИ', mood: 'Свежее оливковое масло, монастыри и дегустации в погребах' },
      zh: { title: '2027年11月', subtitle: '古橄榄丰收节与室内人文圣地', mood: '初榨鲜橄榄油幽香、静谧修道院与地下酒窖品鉴' },
    },
  },
  {
    id: 'me-december',
    monthIndex: 11,
    setting: 'indoor_coastal',
    title: 'DECEMBER 2027',
    subtitle: 'COASTAL LIGHTS & WARM KONOBA HEARTHS',
    image: '/assets/countries/montenegro/me-budva-04.jpg',
    highlights: [
      { label: 'Virpazar Wine & Bleak', linkId: 'me-skadar-02' },
      { label: 'Budva Riviera Lights', linkId: 'me-budva-02' },
      { label: 'Porto Festive Marina', linkId: 'me-boka-05' },
      { label: 'Šipčanik Underground', linkId: 'me-skadar-04' },
      { label: 'Paštrovići Winter Sač', linkId: 'me-budva-04' },
      { label: 'Njeguši Smokehouse', linkId: 'me-lovcen-03' },
      { label: 'Perast Winter Palaces', linkId: 'me-boka-01' },
      { label: 'Cetinje Royal Heritage', linkId: 'me-lovcen-02' },
    ],
    mood: 'Festive coastal stone squares, wood-fired konobas, indoor wine & music',
    translations: {
      sr: { title: 'DECEMBAR 2027', subtitle: 'PRIMORSKA SVJETLA I TOPLI DOMAĆI STOL', mood: 'Praznični trgovi uz more, konobe uz ognjište i virpazarsko vino' },
      es: { title: 'DICIEMBRE 2027', subtitle: 'LUCES COSTERAS Y KONOBAS CÁLIDAS', mood: 'Plazas festivas junto al mar, konobas con fuego y vino de Crmnica' },
      de: { title: 'DEZEMBER 2027', subtitle: 'KÜSTENLICHTER & WARME KONOBAS', mood: 'Festliche Küstenplätze, Kaminfeuer-Konobas und Kellerweine' },
      ru: { title: 'ДЕКАБРЬ 2027', subtitle: 'ОГНИ ПОБЕРЕЖЬЯ И ТЁПЛЫЕ КОНОБЫ', mood: 'Праздничные площади у моря, каминные конобы и вино Вирпазара' },
      zh: { title: '2027年12月', subtitle: '海岸冬夜华灯与暖炉石屋盛宴', mood: '海滨古城节庆灯火、柴火慢炖石屋餐馆与斯库台美酒' },
    },
  },
];


