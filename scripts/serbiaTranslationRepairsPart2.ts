/**
 * Authoritative Translation Repair Payload — Part 2 (RU, ES)
 * Repairs all 48 Serbia recommendation IDs corrupted in WP-09 / Phase 2C (47 IDs + ID "2").
 */

import type { TranslationRecord } from './serbiaTranslationRepairsPart1';

export const RU_REPAIRS: Record<string, TranslationRecord> = {
  "2": {
    title: "Монастырь Манасия",
    shortDescription: "Укреплённый монастырский комплекс начала XV века с 11 мощными башнями — центр Ресавской книжной школы и шедевр средневековых фресок.",
    longDescription: "Основанный деспотом Стефаном Лазаревичем в 1407–1418 годах, монастырь Манасия (Ресава) является вершиной моравского зодчества. Одиннадцать оборонительных башен окружают Троицкую церковь со знаменитыми фресками «Святых воинов», а Ресавская школа десятилетиями сохраняла рукописное наследие Балкан.",
    location: "Деспотовац"
  },
  "12": {
    title: "Смотровая площадка Баньска-Стена",
    shortDescription: "Самая впечатляющая панорама Сербии над изумрудным каньоном реки Дрины в национальном парке Тара.",
    longDescription: "Расположенная на высоте 1 065 метров площадка Баньска-Стена открывает захватывающий вид на километровый каньон Дрины и озеро Перучац. Тропа проходит через густые леса эндемичной сербской ели (ели Панчича) — живого ископаемого третичного периода.",
    location: "Национальный парк Тара"
  },
  "13": {
    title: "Джаволя-Варош (Город Дьявола)",
    shortDescription: "Уникальный памятник природы из более чем 200 каменных столбов, созданных эрозией и окутанных древними легендами.",
    longDescription: "Джаволя-Варош насчитывает 202 андезитовые фигуры высотой от 2 до 15 метров, сформированные тысячелетней эрозией вулканического туфа. Два высококислотных минеральных источника (pH 1,5) и предания об окаменевших свадебных гостях объединяют редкую геологию с балканским фольклором.",
    location: "Куршумлия"
  },
  "16": {
    title: "Феликс Ромулиана (Гамзиград)",
    shortDescription: "Включённый в список ЮНЕСКО императорский дворец Галерия с выдающимися римскими напольными мозаиками.",
    longDescription: "Феликс Ромулиана в Гамзиграде была парадной резиденцией римского императора Галерия (293–311 гг.), названной в честь его матери Ромулы. Мощные укрепления с 20 башнями, остатки двух храмов и мозаики «Дионис» и «Охотники» отражают расцвет позднеантичного искусства.",
    location: "Гамзиград, Заечар"
  },
  "17": {
    title: "Археологический парк Виминациум",
    shortDescription: "Античная столица римской провинции с сохранившимися римскими судами и скелетом мамонта возрастом в миллионы лет.",
    longDescription: "Виминациум был столицей римской провинции Верхняя Мёзия и лагерем VII Клавдиева легиона с населением до 40 000 человек. Комплекс включает амфитеатр, термы с подогревом полов, мавзолей и уникальный Парк мамонтов со скелетом мамонтихи Вики, найденным на глубине 27 метров.",
    location: "Костолац, Пожаревац"
  },
  "18": {
    title: "Джердапское ущелье (Железные Ворота)",
    shortDescription: "Самый длинный речной каньон Европы — величественный рубеж империй, где Дунай прорывается сквозь горы.",
    longDescription: "Джердапское ущелье — крупнейшее речное ущелье Европы, состоящее из четырёх теснин и трёх котловин. Здесь проходил римский Лимес, отмеченный высеченной в скале Таблицей Траяна (100 г. н. э.), а в районе Казана русло сужается до 150 метров при глубине до 90 метров.",
    location: "Голубац – Дони-Милановац"
  },
  "19": {
    title: "Голубацкая крепость",
    shortDescription: "Одна из самых впечатляющих средневековых крепостей на Дунае, охраняющая вход в Железные Ворота.",
    longDescription: "Возведённая в XIV веке у входа в Джердапское ущелье, крепость состоит из десяти башен, соединённых массивными стенами. За неё веками боролись сербы, венгры и османы, а после масштабной реставрации 2019 года она превратилась в первоклассный исторический парк над Дунаем.",
    location: "Голубац"
  },
  "20": {
    title: "Лепенски-Вир",
    shortDescription: "Важнейший мезолитический археологический памятник Европы возрастом более 8 000 лет с загадочными каменными скульптурами.",
    longDescription: "Открытое в 1967 году Драгославом Срейовичем поселение Лепенски-Вир (9500–6000 гг. до н. э.) считается древнейшим плановым поселением мира. Трапециевидные жилища и древнейшие в Европе монументальные рыбоподобные скульптуры бережно сохранены под крышей современного музея на берегу Дуная.",
    location: "Рядом с Дони-Милановацем"
  },
  "21": {
    title: "Фрушка-Гора",
    shortDescription: "«Святая гора» Воеводины, объединяющая лесную тишину, 16 православных монастырей и бутик-винодельни.",
    longDescription: "Фрушка-Гора — природный и духовный заповедник северной Сербии, чьи монастыри веками берегли сербскую культуру. Сегодня это идеальное место для 1–3-дневного спокойного отдыха среди лесных троп, монастырского мёда и изысканных локальных виноделен.",
    location: "Национальный парк Фрушка-Гора"
  },
  "22": {
    title: "Мокра-Гора",
    shortDescription: "Самый кинематографичный горный край Сербии — родина легендарной узкоколейки «Шарганская восьмёрка» и деревянного зодчества.",
    longDescription: "Мокра-Гора дарит ностальгическое путешествие по горам западной Сербии. Её главное сокровище — историческая железная дорога «Шарганская восьмёрка», петляющая сквозь туннели и ущелья, гармонично дополненная самобытной эстетикой деревни Дрвенград.",
    location: "Златиборский округ"
  },
  "25": {
    title: "Раяцкие пимницы",
    shortDescription: "Уникальная винная деревня из более чем 270 каменных погребов XVIII века в восточной Сербии.",
    longDescription: "Раяцкие пимницы — неповторимый ансамбль каменных винных погребов XVIII — начала XX века, построенных жителями Раяца исключительно для выдержки вина. Рядом сохранилось старинное кладбище с солнечными символами, а главной гордостью края остаётся редкий сорт Чёрная Тамьяника.",
    location: "Рядом с Неготином"
  },
  "26": {
    title: "Стара-Планина",
    shortDescription: "Один из наименее урбанизированных горных массивов Сербии с первозданной природой, водопадами и пастушескими традициями.",
    longDescription: "Стара-Планина хранит высшую точку центральной Сербии Миджор (2 169 м), каменное село Гостуша и впечатляющий 25-метровый водопад Тупавица. Здесь сохранился подлинный уклад горных пастухов, выдержанные сыры, целебные травы и глубокая тишина вдалеке от мегаполисов.",
    location: "Юго-Восточная Сербия"
  },
  "27": {
    title: "Ресторан Homa",
    shortDescription: "Пионер современной высокой кухни Белграда — минималистичное пространство, объединяющее локальные продукты и передовые техники.",
    longDescription: "Ресторан Homa на Дорчоле под руководством шефа Филипа Чирича — один из первых сербских ресторанов, рекомендованных гидом Мишлен. Лаконичный белый интерьер фокусирует внимание на дегустационных сетах из 8 или 12 перемен с мангалицей, лесными трюфелями и современным авторским почерком.",
    location: "Дорчол, Белград"
  },
  "29": {
    title: "Ресторан Kalemegdanska Terasa",
    shortDescription: "Ужин на закате и живой джаз в стенах Белградской крепости с видом на слияние Савы и Дуная.",
    longDescription: "Расположенная у ворот Зиндан XV века в Белградской крепости, Kalemegdanska Terasa десятилетиями объединяет высокую кухню с французским акцентом и панораму Большого Военного острова. Вечерний джаз воссоздаёт утончённую атмосферу межвоенного Белграда.",
    location: "Калемегдан, Белград"
  },
  "30": {
    title: "Дрвенград (Кюстендорф)",
    shortDescription: "Художественная деревянная горная деревня режиссёра Эмира Кустурицы — синтез традиционного зодчества и кино.",
    longDescription: "Дрвенград на холме Мечавник был создан Эмиром Кустурицей в 2004 году для фильма «Жизнь как чудо». Все деревянные дома, церковь Святого Саввы и кинотеатр перенесены из старинных сёл, а сама деревня ежегодно принимает звёзд мирового кино на фестивале Кюстендорф.",
    location: "Мокра-Гора"
  },
  "32": {
    title: "Национальный парк Тара",
    shortDescription: "Главное горное направление Сербии для лесного восстановления — густые хвойные леса, каньон Дрины и Баньска-Стена.",
    longDescription: "Национальный парк Тара — родина реликтовой сербской ели (Picea omorika), открытой Иосифом Панчичем в 1875 году, и заповедник бурого медведя. Глубокий каньон Дрины и отсутствие массового шума превращают Тару в идеальное место для перезагрузки среди первозданной природы.",
    location: "Западная Сербия"
  },
  "33": {
    title: "Ресторан Tri Šešira («Три шляпы»)",
    shortDescription: "Один из старейших и самых узнаваемых традиционных ресторанов Белграда в богемной Скадарлии с 1864 года.",
    longDescription: "Основанная в 1864 году кафана «Три шляпы» хранит дух и гастрономические ритуалы старого Белграда XIX века. Среди брусчатки Скадарлии под живую староградскую музыку здесь подают томлёные чорбы и классические блюда на гриле.",
    location: "Скадарлия, Белград"
  },
  "34": {
    title: "Суботица и Палич",
    shortDescription: "Изысканный центральноевропейский анклав с шедеврами венгерского модерна и историческим озёрным курортом.",
    longDescription: "Суботица славится архитектурой венгерского сецессиона — дворцом Райхля (1904) и Ратушей с керамикой Жолнаи. Соседнее озеро Палич принимало Паличские спортивные игры ещё в 1880 году, а северные виноградники рождают утончённые «вина с песков».",
    location: "Северная Воеводина"
  },
  "36": {
    title: "Наивное искусство Ковачицы",
    shortDescription: "Всемирно признанная школа народной живописи словацкой общины Баната с яркими, сказочными сельскими сюжетами.",
    longDescription: "С 1940-х годов словацкая община Ковачицы развивает уникальное направление наивного искусства. Работы знаменитой Зузаны Халуповой отмечены ЮНИСЕФ, а красочные полотна, отражающие душу паннонской деревни, высоко ценятся коллекционерами всего мира.",
    location: "Южный Банат"
  },
  "37": {
    title: "Ресторан Ambar",
    shortDescription: "Современная балканская кухня в формате небольших блюд на набережной Савы — стильное знакомство с региональными вкусами.",
    longDescription: "В исторических кирпичных складах Бетон-Халы ресторан Ambar переосмысливает сербские деликатесы — айвар, каймак, урнебес и авторский гриль — в концепции «балканских тапас», дополняя меню бутик-винами и более чем 40 сортами премиальной ракии.",
    location: "Бетон-Хала, Белград"
  },
  "42": {
    title: "Ресторан Salon 1905",
    shortDescription: "Парадная высокая кухня в историческом здании Геозавода — эстетика Белграда эпохи модерна и классические европейские техники.",
    longDescription: "Salon 1905 разместился в шедевре архитектуры 1907–1910 годов — здании Белградского кооператива, поражающем отделкой из мрамора, бронзы и сусального золота. Кухня соединяет локальные органические продукты с высокой европейской классикой в духе Прекрасной эпохи.",
    location: "Савамала, Белград"
  },
  "44": {
    title: "Музей под открытым небом Сирогойно («Старо Село»)",
    shortDescription: "Аутентичная этнографическая деревня XIX века и родина легендарной школы ручного вязания Сирогойно.",
    longDescription: "Музей «Старо Село» в Сирогойно объединяет свыше 40 подлинных деревянных срубов возрастом до 150 лет, отражающих быт динарского нагорья. Здесь же в 1970-х годах зародился знаменитый стиль шерстяных свитеров Сирогойно, покоривший подиумы Парижа.",
    location: "Златиборский край"
  },
  "45": {
    title: "Нишская крепость",
    shortDescription: "Величественная османская крепость на римском фундаменте в родном городе императора Константина Великого.",
    longDescription: "Современная крепость 1723 года возвышается над руинами античного Наисса и византийских укреплений. Внутри сохранились мечеть Бали-бега XVI века, римский лапидарий и старинный хамам, а летом бастионы становятся сценой международного джазового фестиваля Nišville.",
    location: "Ниш, Южная Сербия"
  },
  "46": {
    title: "Ресавская пещера",
    shortDescription: "Одна из самых впечатляющих оборудованных пещер Балкан с кальцитовыми залами возрастом десятки миллионов лет.",
    longDescription: "Открытая в 1962 году Ресавская пещера протянулась на 4,5 км, из которых 800 метров подсвечены и открыты для гостей. При постоянной температуре 7 °C в залах возрастом 80 миллионов лет сияют белые и красные кальцитовые образования; поездку идеально дополнить визитом в монастырь Манасия.",
    location: "Центрально-Восточная Сербия"
  },
  "47": {
    title: "Comunale Caffè e Cucina",
    shortDescription: "Космополитичная атмосфера Белграда на берегу Савы — средиземноморская кухня и индустриальный шик в Бетон-Хале.",
    longDescription: "Comunale в кирпичных портовых залах Бетон-Халы стал пионером индустриального шика на белградской набережной. Длинные общие столы располагают к неспешной трапезе с выверенной итальянской и адриатической кухней — от пиццы долгой ферментации до свежих морепродуктов.",
    location: "Бетон-Хала, Белград"
  },
  "48": {
    title: "Каньон Лазаря (Lazarev Canyon)",
    shortDescription: "Один из самых диких и глубоких каньонов Сербии — первозданные известняковые скалы и леса для ценителей дикой природы.",
    longDescription: "Каньон Лазаря — самый глубокий и протяжённый каньон восточной Сербии с 4,5 км почти отвесных известняковых стен. Более 70 пещер, включая знаменитую Лазареву пещеру, и нетронутая экосистема дарят редкий опыт подлинного уединения без коммерческого шума.",
    location: "Рядом с Бором"
  },
  "52": {
    title: "Гастрономия Пирота",
    shortDescription: "Самобытная горная кулинария юго-восточной Сербии — выдержанный качкаваль, глаженая колбаса и нежная ягнятина.",
    longDescription: "Пирот объединяет знаменитое ковроткачество с выдающимся балканским терруаром. Защищённые по географическому происхождению «пеглана кобасица» и зрелый сыр качкаваль в сочетании с томлёной горной ягнятиной олицетворяют безупречную ремесленную кухню.",
    location: "Юго-Восточная Сербия"
  },
  "54": {
    title: "Храм Святого Саввы",
    shortDescription: "Один из крупнейших православных храмов мира и духовный символ Белграда с величественными золотыми мозаиками.",
    longDescription: "Центральный купол Храма Святого Саввы на Врачаре возвышается на 70 метров. Интерьер украшают 15 000 квадратных метров золотой мозаики работы Николая Мухина — один из грандиознейших мозаичных ансамблей в истории христианства, дополненный роскошной криптой.",
    location: "Врачар, Белград"
  },
  "55": {
    title: "Винные дороги Шумадии",
    shortDescription: "Самый динамичный современный винодельческий регион Сербии — живописные холмы, бутик-винодельни и возрождение местных сортов.",
    longDescription: "Шумадия, которую называют «сербской Тосканой», переживает настоящий винный ренессанс. Винодельни Александрович и Радованович возродили королевские традиции Опленца 1920-х годов, создавая элегантный Совиньон Блан, Рислинг и автохтонный Прокупац.",
    location: "Центральная Сербия"
  },
  "56": {
    title: "Опленац и Королевский мавзолей",
    shortDescription: "Династическое сердце современной Сербии — храм на вершине холма с одним из самых богатых мозаичных интерьеров Европы.",
    longDescription: "Церковь Святого Георгия и мавзолей династии Карагеоргиевичей основаны королём Петром I. Интерьер сложен из более чем 40 миллионов кусочков смальты 15 000 оттенков, образующих 725 композиций — точных копий лучших средневековых сербских фресок.",
    location: "Топола, Центральная Сербия"
  },
  "57": {
    title: "Горный курорт Копаоник",
    shortDescription: "Главный высокогорный курорт Сербии — круглогодичное направление для лыж, треккинга и спа на «Горе солнца».",
    longDescription: "Копаоник славится субальпийским климатом и 160 солнечными днями в году. Бывший средневековый горнорудный центр сегодня объединяет первоклассные отели, лыжные трассы, чистейший воздух национального парка и изысканную гастрономию.",
    location: "Южная Сербия"
  },
  "58": {
    title: "Кафаны старого Земуна",
    shortDescription: "Подлинная прибрежная гастрономия старого Земуна — рыбные рестораны, австро-венгерский колорит и тамбураши.",
    longDescription: "Старый Земун сохранил неповторимое центральноевропейское очарование на набережной Дуная. В старинных кафанах у подножия башни Гардош (1896) подают ароматную дунайскую уху под неспешные мелодии староградской музыки на закате.",
    location: "Земун, Белград"
  },
  "62": {
    title: "Водно-болотный заповедник Царска-Бара",
    shortDescription: "Одна из богатейших водных экосистем Балкан — приют более чем 250 видов птиц среди каналов Паннонской равнины.",
    longDescription: "Охраняемый Рамсарской конвенцией заповедник Царска-Бара у слияния Бегея и Тисы объединяет тростниковые заросли, ивовые рощи и степь. Спокойная лодочная прогулка по Старому Бегею позволяет увидеть рыжую цаплю, орлана-белохвоста и обрести полную тишину.",
    location: "Рядом с Зренянином"
  },
  "63": {
    title: "Бутик-винокурни ракии",
    shortDescription: "Знакомство с ремесленным движением сербской ракии — семейные винокурни, создающие терруарные сливовые, айвовые и абрикосовые дистилляты.",
    longDescription: "Движение бутик-ракии стало балканским аналогом культуры односолодового виски. Семейные хозяйства отбирают автохтонные сорта сливы Црвена Ранка и груши Вильямс и выдерживают их в сербском дубе, раскрывая утончённую алхимию фруктов и гостеприимства.",
    location: "Разные регионы Сербии"
  },
  "67": {
    title: "Мастерская пиротского килима",
    shortDescription: "Объект нематериального наследия ЮНЕСКО — двустороннее ручное ткачество на вертикальном станке с древними геометрическими узорами.",
    longDescription: "Пиротское ковроткачество хранит многовековую традицию создания двусторонних килимов из горной шерсти с 95 каноническими узорами и 122 орнаментами. В мастерских вроде «Дамско срце» рождаются текстильные шедевры, некогда служившие дипломатическими дарами монархам.",
    location: "Пирот, Юго-Восточная Сербия"
  },
  "70": {
    title: "Фестиваль трубачей в Гуче",
    shortDescription: "Крупнейший в мире слёт духовых оркестров — неукротимая энергия балканской души и виртуозность медных труб.",
    longDescription: "Гуча — неофициальная мировая столица балканской трубы, выросшая из военных оркестров XIX века и обогащённая темпераментной цыганской виртуозностью. Ежегодный праздник собирает сотни тысяч гостей ради живой музыки, традиционной кухни и подлинного веселья.",
    location: "Гуча, Юго-Западная Сербия"
  },
  "72": {
    title: "Воеводинские салаши (этно-усадьбы)",
    shortDescription: "Эталон культуры Slow Food на Паннонской равнине — неспешные многочасовые обеды в старинных усадьбах XIX века.",
    longDescription: "Салаши, такие как знаменитый Salaš 137, составляют духовный и кулинарный стержень Воеводины. Томлёная утка с маком, домашний штрудель, локальные вина и мягкое звучание тамбурицы переносят гостей в размеренный ритм северной равнины.",
    location: "Окрестности Нови-Сада / Воеводина"
  },
  "75": {
    title: "Лесная перезагрузка на Таре и поход к Баньска-Стене",
    shortDescription: "Одна из самых восстановительных коротких троп на Балканах — густые хвойные леса внезапно раскрываются над каньоном Дрины.",
    longDescription: "Маршрут к Баньска-Стене — подлинный сеанс лесной терапии среди реликтовых елей Панчича. Финальная точка над километровым обрывом Дрины сочетает доступность прогулки с масштабом высокогорной дикой природы.",
    location: "Национальный парк Тара"
  },
  "76": {
    title: "Спокойный рафтинг по Дрине и прибрежные лоджи",
    shortDescription: "Неспешный сплав, посвящённый созерцанию изумрудного каньона, прозрачной горной воды и отдыху на реке.",
    longDescription: "Мягкий рафтинг по Дрине делает акцент на тишине и красоте, а не на экстриме. Маршрут проходит мимо знаменитого «Домика на скале» (1968), а обеды со свежей форелью и ракией на частных деревянных плотах открывают неспешную культуру реки.",
    location: "Западная Сербия / Дрина"
  },
  "77": {
    title: "Горы Дурмитор и Чёрное озеро (экскурсия)",
    shortDescription: "Ледниковые озёра, умеренный треккинг и известняковые вершины в ландшафте под охраной ЮНЕСКО.",
    longDescription: "Национальный парк Дурмитор на севере Черногории идеально дополняет маршрут по западной Сербии. Здесь сверкают 18 ледниковых озёр «Горные очи» во главе с Чёрным озером, а знаменитый мост Джурджевича Тара (1940) соединяет берега глубочайшего каньона.",
    location: "Северная Черногория"
  },
  "78": {
    title: "Винные маршруты на электровелосипедах по Фрушка-Горе",
    shortDescription: "Лёгкая физическая активность в сочетании с гастрономией и винной культурой среди лесных дорог и виноградников.",
    longDescription: "Маршруты на электровелосипедах по «Святой горе» Фрушка-Гора соединяют 16 монастырей и бутик-винодельни вокруг Ирига, прославленные пряным вином Бермет. Удобные лесные и виноградные дороги делают поездку самым утончённым активным гастромаршрутом севера Сербии.",
    location: "Фрушка-Гора"
  },
  "79": {
    title: "Частная Дринская регата",
    shortDescription: "Индивидуальный сплав на деревянных плотах по изумрудному каньону с купанием и обедом на воде.",
    longDescription: "В отличие от массового фестиваля, частный сплав на деревянных плотах по километровому каньону Дрины посвящён тишине и уединению. Плавучая кухня, остановки для купания в прохладной воде и густые зелёные склоны создают совершенный контраст мегаполису.",
    location: "Байина-Башта / Дрина"
  },
  "80": {
    title: "Ада-Циганлия — активный отдых у воды",
    shortDescription: "Главная городская зона движения Белграда: велосипеды, каяки, сапборды и лесные тропы в черте города.",
    longDescription: "Ада-Циганлия, «Белградское море», — полуостров на реке Саве с Голубым флагом, семикилометровым озером, девятью километрами пляжей и сетью лесных и велодорожек. Самый быстрый способ переключиться на спорт и природу, не покидая столицу.",
    location: "Белград"
  },
  "81": {
    title: "Виа феррата Каблар — мягкое вертикальное приключение",
    shortDescription: "Оборудованные скальные маршруты для начинающих с захватывающими панорамами Овчарско-Кабларского ущелья.",
    longDescription: "Виа феррата Каблар проходит по известняковым утесам над меандрами Западной Моравы и десятью средневековыми монастырями «Сербской Святой Горы». Безопасный вертикальный маршрут дарит круговую панораму и идеально сочетается с термальными источниками Овчар-Бани.",
    location: "Овчарско-Кабларское ущелье"
  },
  "82": {
    title: "Конные прогулки по плато Златибор",
    shortDescription: "Кураторские конные маршруты по мягким горным пастбищам, сосновым лесам и тихим сельским тропам.",
    longDescription: "Высокогорное плато Златибор (900–1 100 м) славится богатой конной традицией. Прогулки проходят по историческим тропам вдали от туристического центра, сочетая спокойный ритм верховой езды и целебный воздух горного курорта.",
    location: "Златиборский край"
  },
  "84": {
    title: "Каякинг на закате у стен Белградской крепости",
    shortDescription: "Медитативная водная прогулка на слиянии Савы и Дуная с видом на бастионы Калемегдана и вечерний город.",
    longDescription: "Каякинг у слияния Савы и Дуная открывает двухтысячелетнюю историю Белграда с воды. Проходя под стенами крепости XVIII века и подсвеченным памятником Победителю в лучах заката, путешественник обретает редкую тишину в сердце столицы.",
    location: "Слияние рек, Белград"
  },
  "85": {
    title: "Сплав по реке Тара (Splavarenje Tarom)",
    shortDescription: "Рафтинг и сплав по самому глубокому каньону Европы — погружение в тишину, сосновые леса и бирюзовую воду.",
    longDescription: "Сплав по реке Тара в каньоне глубиной до 1 333 метров — встреча с дикой природой под охраной ЮНЕСКО. Древняя традиция лесосплава превратилась в изысканное экоприключение среди кристальной бирюзовой воды и величественных известняковых стен.",
    location: "Каньон реки Тара"
  },
  "101": {
    title: "Джазовый фестиваль Nišville",
    shortDescription: "Изысканный живой джаз в сочетании с лучшей кухней и винами южной Сербии внутри османской крепости.",
    longDescription: "Nišville объединяет выступления мировых звёзд джаза с пряной гастрономией и виноделием юга Сербии. В тёплом свете фонарей среди каменных стен Нишской крепости царит неспешная, утончённая атмосфера летнего музыкального праздника.",
    location: "Нишская крепость"
  }
};

export const ES_REPAIRS: Record<string, TranslationRecord> = {
  "2": {
    title: "Monasterio de Manasija",
    shortDescription: "Conjunto monástico fortificado de principios del siglo XV rodeado por 11 imponentes torres, célebre por sus frescos y su escuela literaria.",
    longDescription: "Fundado por el déspota Stefan Lazarević entre 1407 y 1418, Manasija (Resava) es la cumbre de la escuela arquitectónica de Morava. Sus once torres defensivas protegen la iglesia de la Santísima Trinidad y sus extraordinarios frescos de los Santos Guerreros, además del célebre scriptorium de Resava.",
    location: "Despotovac"
  },
  "12": {
    title: "Mirador Banjska Stena",
    shortDescription: "La panorámica más impresionante de Serbia sobre el cañón esmeralda del río Drina en el Parque Nacional Tara.",
    longDescription: "A 1.065 metros de altitud, Banjska Stena ofrece una perspectiva vertiginosa sobre el cañón del Drina, de 1.000 metros de profundidad, y el lago Perućac. El sendero atraviesa bosques de pícea de Serbia (Picea omorika), un fósil viviente del Terciario.",
    location: "Parque Nacional Tara"
  },
  "13": {
    title: "Đavolja Varoš (Ciudad del Diablo)",
    shortDescription: "Maravilla natural de más de 200 pilares de piedra esculpidos por la erosión y envueltos en antiguas leyendas locales.",
    longDescription: "Đavolja Varoš reúne 202 columnas de andesita de entre 2 y 15 metros modeladas por milenios de erosión volcánica. Dos manantiales minerales extremadamente ácidos (pH 1,5) y la leyenda de los invitados petrificados fusionan ciencia geológica y folclore balcánico.",
    location: "Kuršumlija"
  },
  "16": {
    title: "Felix Romuliana (Gamzigrad)",
    shortDescription: "Palacio imperial romano declarado Patrimonio de la Humanidad por la UNESCO, célebre por sus exquisitos mosaicos.",
    longDescription: "Construido por el emperador Galerio (293–311 d. C.) como residencia de retiro en honor a su madre Rómula, Felix Romuliana conserva murallas con 20 torres, dos templos y excepcionales mosaicos tardorromanos como los de Dioniso y los Cazadores.",
    location: "Gamzigrad, Zaječar"
  },
  "17": {
    title: "Parque Arqueológico de Viminacium",
    shortDescription: "Antigua capital provincial romana con barcos preservados y el esqueleto de un mamut de millones de años.",
    longDescription: "Viminacium fue la capital de Moesia Superior y campamento de la Legio VII Claudia, llegando a albergar 40.000 habitantes. El recinto exhibe un anfiteatro, termas con calefacción subterránea, mausoleo y el Parque del Mamut con el esqueleto «Vika», hallado a 27 metros de profundidad.",
    location: "Kostolac, Požarevac"
  },
  "18": {
    title: "Garganta de Đerdap (Puertas de Hierro)",
    shortDescription: "El cañón fluvial más largo de Europa — frontera milenaria entre imperios donde el Danubio esculpe las Puertas de Hierro.",
    longDescription: "La garganta de Đerdap es el mayor desfiladero fluvial de Europa, donde el Danubio abre paso entre los Cárpatos y los Balcanes. Antiguo Limes romano señalado por la Tabula Traiana (año 100 d. C.), el río llega a estrecharse a 150 metros con 90 metros de profundidad.",
    location: "Golubac – Donji Milanovac"
  },
  "19": {
    title: "Fortaleza de Golubac",
    shortDescription: "Una de las fortificaciones fluviales medievales más majestuosas de los Balcanes, guardiana de las Puertas de Hierro.",
    longDescription: "Alzada en el siglo XIV a la entrada del desfiladero de Đerdap, la fortaleza de Golubac enlaza diez torres mediante recias murallas sobre el Danubio. Disputada por serbios, húngaros y otomanos y restaurada por completo en 2019, es hoy un parque histórico de primer nivel.",
    location: "Golubac"
  },
  "20": {
    title: "Lepenski Vir",
    shortDescription: "El yacimiento mesolítico más importante de Europa, con más de 8.000 años de historia y enigmáticas esculturas prehistóricas.",
    longDescription: "Descubierto en 1967 por Dragoslav Srejović, Lepenski Vir (9500–6000 a. C.) es el asentamiento planificado más antiguo del mundo. Sus viviendas trapezoidales y las primeras esculturas monumentales de arenisca de Europa se exhiben en un luminoso museo moderno sobre el propio sitio.",
    location: "Cerca de Donji Milanovac"
  },
  "21": {
    title: "Fruška Gora",
    shortDescription: "La «Montaña Sagrada» de Voivodina combina bienestar forestal con 16 monasterios ortodoxos y bodegas de autor.",
    longDescription: "Fruška Gora es un refugio natural y espiritual en el norte de Serbia, célebre por sus monasterios medievales. Hoy ofrece bodegas boutique, senderos tranquilos entre bosques y miel monástica para escapadas serenas de uno a tres días.",
    location: "Parque Nacional Fruška Gora"
  },
  "22": {
    title: "Mokra Gora",
    shortDescription: "El paisaje montañoso más cinematográfico de Serbia, hogar del legendario tren histórico Šargan Ocho y la arquitectura en madera.",
    longDescription: "Mokra Gora ofrece un viaje nostálgico por las montañas balcánicas con el ferrocarril de vía estrecha Šargan Ocho como emblema, trazando un bucle en forma de ocho entre túneles y bosques junto a la singular aldea de madera impulsada por Emir Kusturica.",
    location: "Distrito de Zlatibor"
  },
  "25": {
    title: "Rajačke Pimnice",
    shortDescription: "Singular aldea vinícola del siglo XVIII con más de 270 bodegas de piedra y una profunda tradición enológica en el este de Serbia.",
    longDescription: "Construidas entre mediados del siglo XVIII y principios del XX en piedra arenisca y roble exclusivamente para criar vino, las Rajačke Pimnice conforman un conjunto irrepetible junto al antiguo cementerio de motivos solares y la rara variedad autóctona Crna Tamjanika.",
    location: "Cerca de Negotin"
  },
  "26": {
    title: "Stara Planina",
    shortDescription: "Uno de los macizos menos urbanizados de Serbia: naturaleza intacta, cascadas espectaculares y tradiciones pastoriles auténticas.",
    longDescription: "Stara Planina alberga el pico Midžor (2.169 m), la aldea de piedra de Gostuša y cascadas como Tupavica (25 m). Lejos del bullicio urbano, invita a descubrir quesos de altura, hierbas medicinales y la profunda quietud de la alta montaña del sudeste serbio.",
    location: "Sudeste de Serbia"
  },
  "27": {
    title: "Restaurante Homa",
    shortDescription: "Pionero de la alta cocina contemporánea en Belgrado — espacio minimalista que une producto local y técnica de vanguardia.",
    longDescription: "Dirigido por el chef Filip Ćirić en Dorćol, Homa es uno de los primeros restaurantes serbios recomendados por la Guía Michelin. Su estética blanca minimalista cede todo el protagonismo a menús degustación de 8 o 12 pases con cerdo mangalica y trufa de bosque.",
    location: "Dorćol, Belgrado"
  },
  "29": {
    title: "Kalemegdanska Terasa",
    shortDescription: "Cenas al atardecer y jazz en vivo entre las murallas de la Fortaleza de Belgrado con vistas a la confluencia del Sava y el Danubio.",
    longDescription: "Ubicada junto a la Puerta Zindan del siglo XV, Kalemegdanska Terasa combina cocina de inspiración francesa con vistas panorámicas a la Gran Isla de la Guerra y el encuentro de los dos ríos, evocando al caer la noche la elegancia del Belgrado de entreguerras.",
    location: "Kalemegdan, Belgrado"
  },
  "30": {
    title: "Drvengrad (Küstendorf)",
    shortDescription: "Aldea artística de madera creada por el cineasta Emir Kusturica — fusión de arquitectura tradicional, nostalgia y cultura de montaña.",
    longDescription: "Situada en la colina de Mećavnik, Drvengrad nació para la película «La vida es un milagro» (2004). Todas sus construcciones de madera —incluidos la iglesia de San Sava y el cine— proceden de casas rurales rescatadas, y cada año acoge el festival internacional Küstendorf.",
    location: "Mokra Gora"
  },
  "32": {
    title: "Parque Nacional Tara",
    shortDescription: "El gran santuario montañoso de Serbia para sumergirse en bosques puros, aire limpio, el cañón del Drina y Banjska Stena.",
    longDescription: "El Parque Nacional Tara protege la endémica pícea de Pančić, descubierta en 1875, el cañón del Drina de 1.000 metros de profundidad y el hábitat del oso pardo. Su calma lejos del turismo masivo lo convierte en un refugio privilegiado de biodiversidad europea.",
    location: "Oeste de Serbia"
  },
  "33": {
    title: "Tri Šešira (Tres Sombreros)",
    shortDescription: "Uno de los restaurantes tradicionales más antiguos y emblemáticos de Belgrado, corazón del barrio bohemio de Skadarlija desde 1864.",
    longDescription: "Fundado en 1864 en la calle adoquinada de Skadarlija, Tri Šešira conserva intactos los rituales gastronómicos del Belgrado del siglo XIX. Guisos tradicionales, carnes a la brasa y música acústica «starogradska» acompañan una velada llena de historia.",
    location: "Skadarlija, Belgrado"
  },
  "34": {
    title: "Subotica y Palić",
    shortDescription: "Refinado enclave centroeuropeo célebre por su arquitectura modernista húngara y un histórico balneario lacustre.",
    longDescription: "Subotica es capital europea de la Secesión húngara, encabezada por el Palacio Raichle (1904) y el Ayuntamiento adornado con cerámica Zsolnay. El cercano lago Palić acogió los Juegos Deportivos de Palić en 1880 y completa el conjunto junto a los minerales «Vinos de las Arenas».",
    location: "Norte de Voivodina"
  },
  "36": {
    title: "Arte Naíf de Kovačica",
    shortDescription: "Movimiento artístico popular de fama internacional creado por la comunidad eslovaca del Banato con vibrantes escenas rurales.",
    longDescription: "Desde los años 40, la minoría eslovaca de Kovačica ha cultivado una escuela singular de arte naíf. Su figura más célebre, Zuzana Halupova, fue distinguida por UNICEF, y sus lienzos llenos de color y vida campesina siguen cautivando a coleccionistas de todo el mundo.",
    location: "Sur del Banato"
  },
  "37": {
    title: "Restaurante Ambar",
    shortDescription: "Cocina balcánica contemporánea en formato de platos pequeños junto al río Sava — introducción cosmopolita a los sabores regionales.",
    longDescription: "Situado en los históricos almacenes de ladrillo de Beton Hala, el premiado Ambar reinterpreta ajvar, kajmak y especialidades a la parrilla como sofisticadas «tapas balcánicas» para compartir, acompañadas de vinos boutique y más de 40 rakijas selectas.",
    location: "Beton Hala, Belgrado"
  },
  "42": {
    title: "Salon 1905",
    shortDescription: "Gran experiencia de alta gastronomía en el histórico edificio Geozavod — estética regia y técnica culinaria europea clásica.",
    longDescription: "Ubicado en la obra maestra de 1907–1910 de la Cooperativa de Belgrado, el Salon 1905 despliega un interior de mármol, bronce y pan de oro. Su cocina combina ingredientes orgánicos locales con técnicas europeas formales al estilo de la Belle Époque belgradense.",
    location: "Savamala, Belgrado"
  },
  "44": {
    title: "Museo al Aire Libre de Sirogojno («Staro Selo»)",
    shortDescription: "Aldea etnográfica auténtica que preserva la vida serrana del siglo XIX y cuna de los célebres tejidos de lana de Sirogojno.",
    longDescription: "El museo «Staro Selo» reúne más de 40 cabañas originales de madera de hasta 150 años para preservar la arquitectura dinárica de Zlatibor. También es hogar del movimiento textil «Estilo Sirogojno», que alcanzó fama internacional en París en los años setenta.",
    location: "Región de Zlatibor"
  },
  "45": {
    title: "Fortaleza de Niš",
    shortDescription: "Imponente fortaleza otomana levantada sobre cimientos romanos en la ciudad natal de Constantino el Grande.",
    longDescription: "La fortaleza actual de 1723 descansa sobre los restos de la antigua Naissus romana y bizantina. En su interior conserva la mezquita Bali-beg (siglo XVI), un lapidario romano y un antiguo hammam, además de ser escenario estival del Festival Internacional de Jazz Nišville.",
    location: "Niš, Sur de Serbia"
  },
  "46": {
    title: "Cueva de Resava",
    shortDescription: "Uno de los sistemas subterráneos mejor acondicionados de los Balcanes, con salas y formaciones de calcita de millones de años.",
    longDescription: "Descubierta en 1962, la cueva de Resava abarca 4,5 km, con 800 metros de pasarelas iluminadas a una temperatura constante de 7 °C. Sus galerías de calcita blanca y roja, moldeadas durante 80 millones de años, combinan a la perfección con el cercano monasterio de Manasija.",
    location: "Centro-Este de Serbia"
  },
  "47": {
    title: "Comunale Caffè e Cucina",
    shortDescription: "Espíritu cosmopolita a orillas del Sava: cocina mediterránea y diseño industrial chic en Beton Hala.",
    longDescription: "Comunale, en los almacenes portuarios de ladrillo de Beton Hala, fue pionero del estilo industrial en la ribera de Belgrado. Sus mesas compartidas celebran sabores italianos y adriáticos precisos, desde pizzas de fermentación lenta hasta pescado fresco al atardecer.",
    location: "Beton Hala, Belgrado"
  },
  "48": {
    title: "Cañón de Lazar (Lazarev Canyon)",
    shortDescription: "Uno de los cañones más salvajes y profundos de Serbia — bosques densos y acantilados calizos para amantes de la naturaleza virgen.",
    longDescription: "Con 4,5 km de paredes casi verticales de piedra caliza, el cañón de Lazar es el más profundo del este de Serbia. Alberga más de 70 cuevas —entre ellas la célebre cueva Lazareva— y una biodiversidad intacta que ofrece una desconexión total lejos de rutas masificadas.",
    location: "Cerca de Bor"
  },
  "52": {
    title: "Gastronomía de Pirot",
    shortDescription: "Auténtica cocina serrana del sudeste serbio, célebre por sus quesos curados, cordero asado lento y cultura del kilim.",
    longDescription: "Pirot une su tradición milenaria del kilim con un terruño pastoral excepcional. La «Peglana kobasica» (salchicha prensada) y el queso curado Kačkavalj cuentan con indicación geográfica protegida, reflejando un saber artesanal profundamente arraigado.",
    location: "Sudeste de Serbia"
  },
  "54": {
    title: "Templo de San Sava",
    shortDescription: "Uno de los templos ortodoxos más grandes del mundo y símbolo de la identidad serbia, coronado por deslumbrantes mosaicos dorados.",
    longDescription: "Erigido en la colina de Vračar con una cúpula de 70 metros, el Templo de San Sava deslumbra con 15.000 metros cuadrados de mosaicos dorados dirigidos por Nikolái Mujin, junto a una majestuosa cripta revestida de mármol y oro.",
    location: "Vračar, Belgrado"
  },
  "55": {
    title: "Rutas del Vino de Šumadija",
    shortDescription: "La región vitivinícola moderna más ambiciosa de Serbia — colinas onduladas, bodegas boutique y renacimiento de uvas autóctonas.",
    longDescription: "Conocida como la «Toscana serbia», Šumadija lidera un brillante renacimiento enológico. Bodegas como Aleksandrović y Radovanović han recuperado la herencia real de Oplenac con Sauvignon Blanc, Riesling y la variedad autóctona Prokupac.",
    location: "Serbia Central"
  },
  "56": {
    title: "Oplenac y Mausoleo Real",
    shortDescription: "El corazón dinástico de la Serbia moderna: iglesia en lo alto de la colina con uno de los interiores de mosaico más ricos de Europa.",
    longDescription: "Fundada por el rey Pedro I Karađorđević, la iglesia de San Jorge en Oplenac alberga el Mausoleo Real. Más de 40 millones de teselas en 15.000 tonalidades componen 725 escenas que reproducen con fidelidad los frescos medievales más valiosos de Serbia.",
    location: "Topola, Serbia Central"
  },
  "57": {
    title: "Estación de Montaña Kopaonik",
    shortDescription: "El principal destino alpino de Serbia — esquí, senderismo y bienestar de alto nivel todo el año en la «Montaña del Sol».",
    longDescription: "Kopaonik disfruta de un microclima subalpino con 160 días de sol anuales. Antiguo centro minero medieval, hoy ofrece hoteles de referencia, pistas de esquí, aire puro de montaña y excelente gastronomía balcánica.",
    location: "Sur de Serbia"
  },
  "58": {
    title: "Kafanas del Viejo Zemun",
    shortDescription: "Auténtica cultura gastronómica junto al Danubio en el encantador Zemun — tabernas de pescado, arquitectura austrohúngara y tamburica.",
    longDescription: "El Viejo Zemun conserva un distintivo espíritu centroeuropeo a orillas del Danubio. Sus kafanas ribereñas al pie de la Torre Gardoš (1896) mantienen viva la sopa tradicional de pescado y la música acústica «starogradska» al caer la tarde.",
    location: "Zemun, Belgrado"
  },
  "62": {
    title: "Humedales de Carska Bara",
    shortDescription: "Uno de los ecosistemas palustres más ricos de los Balcanes — santuario de más de 250 especies de aves en la llanura panónica.",
    longDescription: "Protegida por el convenio Ramsar en la confluencia del Begej y el Tisza, Carska Bara entrelaza carrizales, sauces y estepas. Navegar en silencio por el canal Viejo Begej permite observar garzas imperiales y águilas pigargo en absoluta calma.",
    location: "Cerca de Zrenjanin"
  },
  "63": {
    title: "Destilerías Boutique de Rakija",
    shortDescription: "Recorrido por el movimiento artesanal del aguardiente serbio — destilerías familiares dedicadas a ciruela, membrillo y albaricoque.",
    longDescription: "Las destilerías boutique serbias aplican al aguardiente de fruta la misma devoción por el terruño que los mejores whiskies de malta. Variedades autóctonas como la ciruela Crvena Ranka envejecen en roble serbio logrando una complejidad elegante y aromática.",
    location: "Varias regiones de Serbia"
  },
  "67": {
    title: "Taller del Kilim de Pirot",
    shortDescription: "Patrimonio Cultural Inmaterial de la Humanidad por la UNESCO — tejido a mano en telar vertical con icónica simbología geométrica.",
    longDescription: "El kilim de Pirot conserva siglos de maestría en tejido plano reversible de lana serrana, con 95 motivos codificados y 122 ornamentos. Talleres como «Damsko srce» perpetúan un tesoro textil que antaño se ofrecía como regalo diplomático a reyes y zares.",
    location: "Pirot, Sudeste de Serbia"
  },
  "70": {
    title: "Festival de Trompetas de Guča",
    shortDescription: "El mayor encuentro mundial de bandas de metales — una explosión vibrante de alma balcánica y virtuosismo musical.",
    longDescription: "Guča es la capital mundial oficiosa de la trompeta balcánica, surgida de bandas militares del siglo XIX y transformada por el virtuosismo gitano. Cada verano congrega a cientos de miles de visitantes en una celebración irrepetible de música, hospitalidad y gastronomía.",
    location: "Guča, Sudoeste de Serbia"
  },
  "72": {
    title: "Salaš de Voivodina (Granjas Tradicionales)",
    shortDescription: "La máxima expresión del movimiento Slow Food en la llanura panónica — largas sobremesas en fincas históricas del siglo XIX.",
    longDescription: "Las fincas «salaš», con referentes como Salaš 137, encarnan el alma rural y gastronómica de Voivodina. Pato asado lentamente con semillas de amapola, strudel casero, vinos locales y música de tamburica invitan a saborear el tiempo sin prisas.",
    location: "Alrededores de Novi Sad / Voivodina"
  },
  "75": {
    title: "Bosques de Tara y Caminata a Banjska Stena",
    shortDescription: "Una de las rutas cortas más revitalizantes de los Balcanes — densos pinares que se abren de pronto sobre el cañón del Drina.",
    longDescription: "El sendero hacia Banjska Stena ofrece un auténtico baño de bosque entre píceas endémicas de Pančić hasta asomarse al abismo de 1.000 metros del Drina. Accesible y sereno, regala la grandiosidad visual de la alta montaña sin esfuerzo extremo.",
    location: "Parque Nacional Tara"
  },
  "76": {
    title: "Rafting Suave en el Río Drina y Cabañas Ribereñas",
    shortDescription: "Descenso fluvial de baja intensidad centrado en la calma del cañón, el agua esmeralda y el disfrute pausado.",
    longDescription: "El rafting suave por el Drina prioriza la serenidad sobre la adrenalina. La travesía pasa junto a la célebre «Casa sobre la Roca» (1968) e incluye almuerzos flotantes de trucha fresca y rakija en balsas privadas de madera por uno de los ríos más limpios de Europa.",
    location: "Oeste de Serbia / Drina"
  },
  "77": {
    title: "Monte Durmitor y Lago Negro (Extensión)",
    shortDescription: "Lagos glaciares, senderismo moderado y cumbres calizas en un paisaje protegido por la UNESCO.",
    longDescription: "El Parque Nacional Durmitor, en el norte de Montenegro, complementa a la perfección una ruta por el oeste de Serbia. Reúne 18 lagos glaciares conocidos como «Ojos de la Montaña», liderados por el Lago Negro, y el emblemático puente sobre el río Tara de 1940.",
    location: "Norte de Montenegro"
  },
  "78": {
    title: "Rutas del Vino en Bicicleta Eléctrica por Fruška Gora",
    shortDescription: "Actividad suave combinada con gastronomía y cultura vinícola entre caminos forestales y viñedos.",
    longDescription: "Los recorridos en bicicleta eléctrica por la «Montaña Sagrada» de Fruška Gora enlazan 16 monasterios históricos con bodegas boutique en torno a Irig, famosa por su vino especiado Bermet, sobre carreteras forestales y senderos entre viñedos.",
    location: "Región de Fruška Gora"
  },
  "79": {
    title: "Regata del Drina — Experiencia Fluvial Privada",
    shortDescription: "Navegación curada en balsas privadas por cañones esmeralda con baños en aguas cristalinas y almuerzo a bordo.",
    longDescription: "Lejos de la multitud del evento público, estas balsas privadas de madera recorren el cañón del Drina de 1.000 metros de profundidad con cocina flotante y paradas de baño en total privacidad, rodeadas de bosque virgen.",
    location: "Bajina Bašta / Drina"
  },
  "80": {
    title: "Ada Ciganlija — Vida Activa en el Agua",
    shortDescription: "La gran zona deportiva al aire libre de Belgrado: ciclismo, kayak, paddleboard y paseos por el bosque sin salir de la ciudad.",
    longDescription: "Conocida como el «Mar de Belgrado», la península de Ada Ciganlija sobre el río Sava cuenta con Bandera Azul, un lago de 7 km, 9 km de playas y extensas sendas arboladas para disfrutar de kayak, ciclismo y aire puro en minutos.",
    location: "Belgrado"
  },
  "81": {
    title: "Vía Ferrata Kablar — Aventura Vertical Suave",
    shortDescription: "Rutas equipadas aptas para principiantes con vistas panorámicas espectaculares de la garganta de Ovčar-Kablar.",
    longDescription: "La Vía Ferrata Kablar ofrece un desafío vertical seguro en los riscos calizos del monte Kablar, sobre los meandros del Morava Occidental y los diez monasterios de la «Montaña Sagrada Serbia», combinable con las aguas termales de Ovčar Banja.",
    location: "Garganta de Ovčar-Kablar"
  },
  "82": {
    title: "Equitación en las Tierras Altas de Zlatibor",
    shortDescription: "Paseos a caballo curados por praderas onduladas, bosques de pinos y tranquilos senderos rurales.",
    longDescription: "Entre 900 y 1.100 metros de altitud, la meseta de Zlatibor conserva una arraigada tradición ecuestre. Las rutas guiadas recorren antiguos caminos aldeanos lejos del bullicio, uniendo serenidad, aire puro de montaña y paisajes del oeste serbio.",
    location: "Región de Zlatibor"
  },
  "84": {
    title: "Kayak al Atardecer Bajo la Fortaleza de Belgrado",
    shortDescription: "Travesía urbana meditativa contemplando desde el agua la confluencia fluvial, los clubes flotantes y las murallas de Kalemegdan.",
    longDescription: "Remar en kayak en la confluencia del Sava y el Danubio ofrece una perspectiva única de los 2.000 años de historia de Belgrado. Al atardecer, bajo las murallas del siglo XVIII y el monumento iluminado del Vencedor, la ciudad se transforma en un remanso sereno.",
    location: "Confluencia fluvial, Belgrado"
  },
  "85": {
    title: "Splavarenje Tarom — Rafting en el Río Tara",
    shortDescription: "Rafting y descenso por el cañón más profundo de Europa — silencio, pinares centenarios y aguas turquesa.",
    longDescription: "Descender el río Tara en un cañón de hasta 1.333 metros de profundidad es adentrarse en una naturaleza virgen protegida por la UNESCO. La antigua tradición maderera del «Splavarenje» es hoy una expedición ecológica de aguas turquesa y paredes calizas monumentales.",
    location: "Región del Cañón del Tara"
  },
  "101": {
    title: "Festival de Jazz Nišville",
    shortDescription: "Sofisticado jazz en directo junto a lo mejor de la gastronomía y los vinos del sur de Serbia dentro de una fortaleza otomana.",
    longDescription: "El Festival Nišville reúne a figuras internacionales del jazz con la cocina especiada y la tradición vinícola del sur serbio. Bajo cálidos faroles entre los muros históricos de la Fortaleza de Niš, brinda veladas culturales elegantes y memorables.",
    location: "Fortaleza de Niš"
  }
};
