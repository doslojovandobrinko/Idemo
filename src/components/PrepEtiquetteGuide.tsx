import React, { useState, useEffect } from 'react';
import { ShieldCheck, CheckSquare, Square, Info, Sparkles, Shirt, DollarSign } from 'lucide-react';
import { Recommendation } from '../types';
import { triggerHaptic } from '../App';
import { safeStorage } from '../lib/safeStorage';
import type { CountryId } from '../config/countries';

interface PrepEtiquetteGuideProps {
  recommendation: Recommendation;
  language: string;
  countryId?: CountryId;
}

export function PrepEtiquetteGuide({ recommendation, language, countryId = 'serbia' }: PrepEtiquetteGuideProps) {
  const isNonSerbia = countryId !== 'serbia';
  const categoryStr = (recommendation.category || '').toLowerCase();
  const recId = recommendation.id;

  // Local state for checking items
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  useEffect(() => {
    // Load persisted checkbox status
    try {
      const saved = safeStorage.getItem(`idemo_prep_${recId}`);
      if (saved) {
        setCheckedItems(JSON.parse(saved));
      } else {
        setCheckedItems({});
      }
    } catch (e) {
      console.warn('Failed to load checklist persistence', e);
    }
  }, [recId]);

  const toggleItem = (itemId: string) => {
    const nextCheckState = {
      ...checkedItems,
      [itemId]: !checkedItems[itemId]
    };
    setCheckedItems(nextCheckState);
    triggerHaptic(30);

    try {
      safeStorage.setItem(`idemo_prep_${recId}`, JSON.stringify(nextCheckState));
    } catch (e) {
      console.warn('Failed to save checklist state', e);
    }
  };

  // Content source of truth for the concierge tips
  const content: Record<string, any> = {
    en: {
      title: "Concierge Preparation & Etiquette",
      subtitle: "Tailored insights to match local Belgrade standards",
      tipping_label: "Serbian Tipping Culture",
      dress_label: "Dress Code & Vibe",
      checklist_label: "Essential Preparation Steps",
      completed_status: "Fully Prepared",
      not_completed: "Preparation Pending",
      types: {
        gastronomy_clubbing: {
          tipping: "10% cash/card in restaurants is the gold standard. In high-end lounges, round up bills. Splavovi (river clubs) require cash tips to keep tables secure.",
          dress: "Belgrade Elegance / Smart Casual. Avoid athletic shorts, sandals, or heavy sportswear after 19:00 at Michelin-referenced destinations.",
          items: [
            { id: 'res_auth', label: 'VIP reservation secured via Concierge desk' },
            { id: 'cash_din', label: 'Carry Dinars (RSD) for cash-only gratuities' },
            { id: 'late_vibe', label: 'Arrive fashionably: dinner peaks after 21:00' }
          ]
        },
        history_culture: {
          tipping: "Not expected at monuments or public exhibits. For private tour guides, 500-1000 RSD is standard and highly appreciated.",
          dress: "Respectful / Sanctuary Modest. Orthodox monasteries and historical churches require covered shoulders and long trousers/skirts.",
          items: [
            { id: 'mod_app', label: 'Ensure shoulders and knees are fully covered' },
            { id: 'silent_mode', label: 'Enable silent mode on communication devices' },
            { id: 'footwear', label: 'Wear walking shoes for Belgrade Fortress stone pavements' }
          ]
        },
        wellbeing_nature: {
          tipping: "Round up to the nearest 100 RSD for wellness therapist staff. Gratuity box at standard premium spas is common.",
          dress: "Comfort apparel, robust outerwear for scenic outdoor trails. Bring sleek indoor swimwear & protective pool slippers.",
          items: [
            { id: 'spa_app', label: 'Pack premium swim wear and light dry change' },
            { id: 'water_bottle', label: 'Carry hydration (Srbija tap water is highly safe)' },
            { id: 'digital_slip', label: 'Prepare offline voucher or booking receipt reference' }
          ]
        },
        general: {
          tipping: "Round up small café checks to nearest 50-100 RSD. Politeness with local greetings is more valued than large financial gestures.",
          dress: "Clean Casual / Smart Contemporary. Feel loose, artistic, and modern like citizens of Vračar or Stari Grad.",
          items: [
            { id: 'hello_sr', label: 'Learn to say Hello (Dobar dan) and Thank you (Hvala)' },
            { id: 'map_cache', label: 'Confirm offline Belgrade directions template is saved' },
            { id: 'battery', label: 'Fully charge mobile for premium photos and QR boarding' }
          ]
        }
      }
    },
    sr: {
      title: "Priprema i srpski bonton",
      subtitle: "Personalizovane smernice prilagođene beogradskim standardima",
      tipping_label: "Srpska kultura napojnica",
      dress_label: "Kodeks oblačenja i atmosfera",
      checklist_label: "Ključni koraci za pripremu",
      completed_status: "Sve je spremno!",
      not_completed: "Priprema u toku...",
      types: {
        gastronomy_clubbing: {
          tipping: "10% u restoranima je nepisano pravilo. U luksuznim lokalima zaokružite račun. Splavovi zahtevaju keš za obezbeđivanje rezervisane lokacije.",
          dress: "Beogradska elegancija / Smart Casual. Izbegavajte sportske šorceve i papuče posle 19:00 u renomiranim kulinarskim mestima.",
          items: [
            { id: 'res_auth', label: 'Obezbeđena VIP rezervacija putem Konsijerž tima' },
            { id: 'cash_din', label: 'Ponesite dinare (RSD) za gotovinske napojnice' },
            { id: 'late_vibe', label: 'Krenite lagano: večera počinje najčešće posle 21:00' }
          ]
        },
        history_culture: {
          tipping: "Nije uobičajeno na spomenicima. Za privatne vodiče, 500-1000 RSD je izraz velikog poštovanja.",
          dress: "Pristojna / Manastirska odeća. Hramovi i crkve zahtevaju pokrivena ramena i duge pantalone ili suknje.",
          items: [
            { id: 'mod_app', label: 'Proverite da li su ramena i kolena u potpunosti pokriveni' },
            { id: 'silent_mode', label: 'Utišajte mobilne uređaje u hramovima i muzejima' },
            { id: 'footwear', label: 'Udobna obuća za kaldrmu i kamenje Beogradske tvrđave' }
          ]
        },
        wellbeing_nature: {
          tipping: "Zaokružite račun terapeutu ili maseru na najbližih 100-200 RSD. Kutije za bakšiš su standardne u spa centrima.",
          dress: "Udobna sportska odeća za pešačke staze. Ponesite kupaći kostim i odgovarajuće papuče za bazene.",
          items: [
            { id: 'spa_app', label: 'Spakujte kupaći kostim i laganu presvlaku' },
            { id: 'water_bottle', label: 'Ponesite vodu (česmuša u Beogradu je potpuno bezbedna)' },
            { id: 'digital_slip', label: 'Pripremite oflajn vaučer ili potvrdu o uplati' }
          ]
        },
        general: {
          tipping: "U kafićima zaokružite manji račun za 50 do 100 RSD. Iskren osmeh i topli pozdrav znače više od samog bakšiša.",
          dress: "Čist Casual / Elegantno opušteno. Budite opušteni, umetnički i moderni poput stanara Vračara.",
          items: [
            { id: 'hello_sr', label: 'Naučite osnovne reči: \"Dobar dan\" i \"Hvala\"' },
            { id: 'map_cache', label: 'Proverite da li su lokalna uputstva sačuvana u memoriji' },
            { id: 'battery', label: 'Napunite bateriju za vrhunske fotografije i QR kodove' }
          ]
        }
      }
    },
    es: {
      title: "Preparación y Etiqueta Concierge",
      subtitle: "Información a medida para cumplir con los estándares de Belgrado",
      tipping_label: "Cultura de Propinas en Serbia",
      dress_label: "Código de Vestimenta y Ambiente",
      checklist_label: "Pasos esenciales para preparar",
      completed_status: "Todo Listo",
      not_completed: "Planificación Pendiente",
      types: {
         gastronomy_clubbing: {
            tipping: "El 10% en restaurantes es la regla de oro. En bares de alta gama, redondeé. Los Clubes Flotantes (Splavovi) sugieren efectivo.",
            dress: "Elegancia de Belgrado / Casual Elegante. Evite pantalones deportivos o chanclas tras las 19:00 en sitios michelin.",
            items: [
              { id: 'res_auth', label: 'Confirmar reservación VIP vía mesa Concierge' },
              { id: 'cash_din', label: 'Llevar dinares serbios (RSD) para las propinas directas' },
              { id: 'late_vibe', label: 'Llegue con elegancia: la cena se activa después de las 21:00' }
            ]
         },
         history_culture: {
             tipping: "No esperable en monumentos. Para guías privados locales, de 500 a 1000 RSD es estándar.",
             dress: "Conservador / Modesto. Los monasterios ortodoxos exigen hombros cubiertos y pantalones o faldas largas.",
             items: [
               { id: 'mod_app', label: 'Verifique tener hombros y rodillas cubiertas' },
               { id: 'silent_mode', label: 'Silencie el teléfono dentro de iglesias o museos' },
               { id: 'footwear', label: 'Calce calzado resistente para las piedras de la Fortaleza' }
             ]
         },
         wellbeing_nature: {
              tipping: "Redondeé hasta los 100 RSD más cercanos para el masajista/terapeuta.",
              dress: "Atuendo cómodo y capa impermeable. Traiga traje de baño fino y sandalias limpias.",
              items: [
                { id: 'spa_app', label: 'Empaque traje de baño y una toallita de microfibra' },
                { id: 'water_bottle', label: 'Cargue agua para hidratarse (el grifo es perfectamente potable)' },
                { id: 'digital_slip', label: 'Tenga a mano el boleto, cupón / código guardado' }
              ]
         },
         general: {
              tipping: "Redondeé las cuentas del café hacia los 50-100 RSD. Un saludo cordial es altamente valorado por los locales.",
              dress: "Ocasional Limpio / Contemporáneo Inteligente.",
              items: [
                { id: 'hello_sr', label: 'Aprenda a decir hola (Dobar dan) y gracias (Hvala)' },
                { id: 'map_cache', label: 'Confirme que las direcciones estén en caché offline' },
                { id: 'battery', label: 'Cargue su teléfono para fotos y tickets QR' }
              ]
         }
      }
    },
    de: {
      title: "Concierge-Vorbereitungsguide",
      subtitle: "Persönliche Insider-Tipps für Belgrader Etikette",
      tipping_label: "Trinkgeld-Kultur in Serbien",
      dress_label: "Dresscode & Vibe",
      checklist_label: "Wichtige Vorbereitungsschritte",
      completed_status: "Rundum Vorbereitet",
      not_completed: "Vorbereitung offen",
      types: {
         gastronomy_clubbing: {
            tipping: "10% in Restaurants ist der Standard. In Premium-Lounges runden Sie auf. Splavovi (Flussclubs) erfordern Bargeld für Service.",
            dress: "Belgrade Chic / Smart Casual. Keine sportlichen Shorts oder Sandalen ab 19:00 Uhr bei gehobenen Adressen.",
            items: [
              { id: 'res_auth', label: 'VIP-Gästelistenplatz über Concierge gesichert' },
              { id: 'cash_din', label: 'Bargeld in Dinar (RSD) für Trinkgeld mitführen' },
              { id: 'late_vibe', label: 'Zeitplanung anpassen: Abendessen startet ab 21:00 Uhr' }
            ]
         },
         history_culture: {
             tipping: "An Denkmälern nicht erwartet. Private Tourguides freuen sich über 500-1000 RSD Anerkennung.",
             dress: "Respektvoll / Kirchlich bedeckt. Orthodoxe Kirchen verlangen gedeckte Schultern und Knie.",
             items: [
               { id: 'mod_app', label: 'Schultern und Knie für Sakralbauten bedecken' },
               { id: 'silent_mode', label: 'Telefon in Museen und Kapellen stumm schalten' },
               { id: 'footwear', label: 'Festes Schuhwerk für historische Festungspfade' }
             ]
         },
         wellbeing_nature: {
              tipping: "Für Therapeuten runden Sie diskret auf die nächsten 100-200 RSD auf.",
              dress: "Bequeme Outdoorkleidung. Eigene Badeschuhe und schlichte Swimwear für Spa-Bereiche.",
              items: [
                { id: 'spa_app', label: 'Badetasche mit sauberem Handtuch vorbereiten' },
                { id: 'water_bottle', label: 'Eigenes Wasser dabeihaben (Leitungswasser ist trinkbar)' },
                { id: 'digital_slip', label: 'Buchungsnummer / Buchung offline bereithalten' }
              ]
         },
         general: {
              tipping: "Im Café runden Sie um 50-100 RSD auf. Höflichkeit schlägt Summen.",
              dress: "Clean Casual / Zeitgemäß gepflegt.",
              items: [
                { id: 'hello_sr', label: 'Lernen Sie Hallo (Dobar dan) und Danke (Hvala) zu sagen' },
                { id: 'map_cache', label: 'Wegbeschreibung und Adresse offline speichern' },
                { id: 'battery', label: 'Handy für Tickets und Fotos ausreichend laden' }
              ]
         }
      }
    },
    ru: {
      title: "Подготовка и белградский этикет",
      subtitle: "Рекомендации консьержа для комфортного отдыха без накладок",
      tipping_label: "Культура чаевых в Сербии",
      dress_label: "Дресс-код и стиль",
      checklist_label: "Список необходимых приготовлений",
      completed_status: "Всё готово!",
      not_completed: "Необходимо подготовиться",
      types: {
         gastronomy_clubbing: {
            tipping: "10% в ресторанах — золотой стандарт. В барах высокого уровня принято округлять счет. На сплавах (клубах на реке) чаевые дают наличными.",
            dress: "Belgrade Elegance / Smart Casual. Избегайте спортивных шорт, маек и открытых сланцев после 19:00 в ресторанах Michelin.",
            items: [
              { id: 'res_auth', label: 'Подтверждена резервация стола консьержем' },
              { id: 'cash_din', label: 'Заготовьте наличные динары (RSD) для обслуживающего персонала' },
              { id: 'late_vibe', label: 'Не спешите: ужин в Сербии расцветает после 21:00' }
            ]
         },
         history_culture: {
             tipping: "В музеях не требуется. Частному гиду принято дарить признательность в 500-1000 RSD.",
             dress: "Благопристойный / Манеры приличия. В храмах православных монастырей обязательны закрытые плечи и колени.",
             items: [
               { id: 'mod_app', label: 'Проверьте закрытые плечи и одежду ниже колен' },
               { id: 'silent_mode', label: 'Переведите телефоны в беззвучный режим в святых обителях' },
               { id: 'footwear', label: 'Наденьте удобную обувь для каменной брусчатки Белградской крепости' }
             ]
         },
         wellbeing_nature: {
              tipping: "Рекомендуется округлить чаевые терапевту в спа до ближайших 100-200 динаров.",
              dress: "Удобная спортивная одежда и ветровка. Возьмите купальные принадлежности и чистую сменную обувь.",
              items: [
                { id: 'spa_app', label: 'Приготовьте купальник, плавки и личные шлепанцы' },
                { id: 'water_bottle', label: 'Возьмите бутылку воды (водопроводная вода в Белграде пригодна для питья)' },
                { id: 'digital_slip', label: 'Сохраните билет, ваучер или квитанцию на телефоне' }
              ]
         },
         general: {
              tipping: "В кофейнях округлите мелкие счета на 50-100 динаров. Вежливость и добрый разговор здесь очень любят.",
              dress: "Clean Casual / Прогрессивный городской стиль.",
              items: [
                { id: 'hello_sr', label: 'Выучите основы: Здравствуйте (Dobar dan) и Спасибо (Hvala)' },
                { id: 'map_cache', label: 'Убедитесь, что маршрут доступен офлайн в приложении' },
                { id: 'battery', label: 'Зарядите телефон, чтобы легко фотографировать и считывать QR-код' }
              ]
         }
      }
    },
    zh: {
      title: "尊享世博会礼仪与准备",
      subtitle: "为高品质客户定制的贝尔格莱德本地规范指南",
      tipping_label: "塞尔维亚小费礼仪",
      dress_label: "着装规范与现场氛围",
      checklist_label: "出发及入场必备检查",
      completed_status: "已全部准备就绪",
      not_completed: "正在准备中...",
      types: {
         gastronomy_clubbing: {
            tipping: "餐厅内消费总额的10%是标准。在高档酒廊，建议整数对齐。河上浮动俱乐部（Splavovi）服务需用现金小费致谢。",
            dress: "贝尔格莱德经典优雅 / 雅致休闲。19:00后在米其林推荐名店请避免穿着运动短裤、凉拖鞋或宽松运动装。",
            items: [
              { id: 'res_auth', label: '已通过VIP管家服务台获得专属席位预订' },
              { id: 'cash_din', label: '携带部分第纳尔（RSD）纸币用于面付小费' },
              { id: 'late_vibe', label: '时间规划：晚餐通常要在21点后才会进入高峰氛围' }
            ]
         },
         history_culture: {
             tipping: "纪念馆和公展区不强制给。向私人导游提供500-1000 RSD是极佳致谢意向。",
             dress: "端庄庄重 / 敬拜礼俗。东正教修道院及圣殿要求穿着遮盖肩膀、男士下装过膝、女士着长裙或长裤。",
             items: [
               { id: 'mod_app', label: '确保入场时肩膀与膝盖处于遮盖状态' },
               { id: 'silent_mode', label: '进入教堂及展馆内请开启手机静音模式' },
               { id: 'footwear', label: '穿着防滑行走鞋，贝尔格莱德要塞内部多石板和卵石路' }
             ]
         },
         wellbeing_nature: {
              tipping: "疗养师/理疗师可将余额四舍五入至最接近的100或200 RSD小费箱。",
              dress: "舒适随步活动装。带好拖鞋及深色游泳装入内使用疗养涉水项目。",
              items: [
                { id: 'spa_app', label: '打包准备干净泳衣以及快干备用换洗衣物' },
                { id: 'water_bottle', label: '备一瓶水（贝尔格莱德自来水可放心直接饮用）' },
                { id: 'digital_slip', label: '将电子凭证或预约确认邮件截图保存，防信号盲区' }
              ]
         },
         general: {
              tipping: "在咖啡馆将小钱凑整50或100 RSD。塞尔维亚人热情随和，问候比小费款项更能令其欣然欢喜。",
              dress: "时尚休闲 / 都市简约风。让自己沉浸于贝尔格莱德老城（Stari Grad）艺术感和市民活力中。",
              items: [
                { id: 'hello_sr', label: '学会运用塞尔维亚语问候：你好 (Dobar dan) 和 谢谢 (Hvala)' },
                { id: 'map_cache', label: '确保离线导航地址复制模板无误' },
                { id: 'battery', label: '电量保持充沛，以方便拍摄贝尔格莱德风采与存储电子票证' }
              ]
         }
      }
    }
  };

  const nonSerbiaContent = {
    en: {
      title: 'Concierge Preparation & Etiquette',
      subtitle: countryId === 'montenegro'
        ? 'Tailored local guidance for Montenegro’s coast, karst, and alpine regions'
        : 'Tailored local guidance for Adriatic coastal and heritage venues',
      tipping_label: 'Local Tipping & EUR Custom',
      dress_label: 'Dress Code & Comfort',
      checklist_label: 'Essential Preparation Steps',
      completed_status: 'Prepared',
      not_completed: 'Ready to Pack',
      types: {
        gastronomy_clubbing: {
          tipping: '10% in Euros (€) is appreciated for attentive dining and konoba table service; round up slightly for coastal cafés.',
          dress: 'Adriatic Smart Casual. Breathable linen by day and a light coastal breeze layer for waterfront dinners.',
          items: [
            { id: 'cash_eur', label: 'Carry small Euro (€) notes for family konobas, wine cellars, and tips' },
            { id: 'confirm_res', label: 'Confirm sunset or waterfront table seating ahead of peak hours' },
            { id: 'dress_chk', label: 'Pack a light evening layer for coastal or canyon air' },
          ],
        },
        history_culture: {
          tipping: 'Not expected at fortresses or museums. For private licensed guides or boat skippers, €5–€15 is warmly appreciated.',
          dress: 'Modest shoulders and knees for monasteries (Ostrog, Reževići, Lady of the Rocks). Comfortable grip shoes for limestone steps.',
          items: [
            { id: 'modest_attire', label: 'Bring a light scarf or cover-up for monastery interiors' },
            { id: 'footwear', label: 'Wear grippy walking shoes for polished stone alleys and fortress steps' },
            { id: 'water_bottle', label: 'Bring drinking water and sun protection for open stone ramparts' },
          ],
        },
        wellbeing_nature: {
          tipping: 'For private skippers, canyon rafters, or mountain guides, €10–€20 in cash is customary after half-day or full-day outings.',
          dress: 'Layered outdoor clothing. Alpine valleys (Durmitor, Lovćen) are 12–15°C cooler than the Adriatic coast.',
          items: [
            { id: 'layer_up', label: 'Pack a windproof layer for alpine passes and open boat rides' },
            { id: 'cash_eur', label: 'Carry cash in Euros (€) for national park gates and katun tables' },
            { id: 'offline_ok', label: 'Save offline coordinates before entering canyon or mountain roads' },
          ],
        },
        general: {
          tipping: 'Round up small café bills in Euros (€). A warm local greeting (“Dobar dan” / “Hvala”) always goes far.',
          dress: 'Relaxed coastal smart casual with sun protection and comfortable walking shoes.',
          items: [
            { id: 'hello_local', label: 'Keep warm local greetings handy: Dobar dan & Hvala' },
            { id: 'cash_eur', label: 'Keep small Euro (€) notes ready for boats, tolls, and village stops' },
            { id: 'battery', label: 'Keep your phone charged for offline maps and mountain panoramas' },
          ],
        },
      },
    },
    sr: {
      title: 'Priprema i lokalni bonton',
      subtitle: countryId === 'montenegro'
        ? 'Praktični saveti za primorje, krš i planinske regije Crne Gore'
        : 'Praktični lokalni saveti za primorje i istorijske lokacije',
      tipping_label: 'Napojnice i plaćanje u evrima (€)',
      dress_label: 'Oblačenje i udobnost',
      checklist_label: 'Koraci za pripremu',
      completed_status: 'Spremno',
      not_completed: 'Za poneti',
      types: {
        gastronomy_clubbing: {
          tipping: 'Oko 10% u evrima (€) je uobičajeno za dobru uslugu u konobama i restoranima; u kafićima se račun blago zaokružuje.',
          dress: 'Primorski smart casual. Lagana garderoba danju i tanji sloj za večeri uz more ili u brdima.',
          items: [
            { id: 'cash_eur', label: 'Ponesite sitnije evre (€) za porodične konobe, vinarije i napojnice' },
            { id: 'confirm_res', label: 'Potvrdite sto uz more ili za zalazak sunca unapred' },
            { id: 'dress_chk', label: 'Ponesite laganu jaknu za večernji primorski povetarac' },
          ],
        },
        history_culture: {
          tipping: 'Nije očekivano na tvrđavama i u muzejima. Za privatne vodiče i skipere €5–€15 je lep znak pažnje.',
          dress: 'Pristojna odeća za manastire (pokrivena ramena i kolena) i stabilna obuća za kamene stepenice.',
          items: [
            { id: 'modest_attire', label: 'Ponesite laganu maramu za ulazak u manastire' },
            { id: 'footwear', label: 'Stabilna obuća za kamenu kaldrmu i stepeništa tvrđava' },
            { id: 'water_bottle', label: 'Voda i zaštita od sunca za otvorene zidine' },
          ],
        },
        wellbeing_nature: {
          tipping: 'Za privatne skipere, rafting vodiče i planinske vodiče uobičajeno je €10–€20 u gotovini.',
          dress: 'Slojevita odeća — Durmitor i Lovćen su i leti 12–15°C svežiji od primorja.',
          items: [
            { id: 'layer_up', label: 'Ponesite jaknu protiv vetra za planinske prevoje i čamce' },
            { id: 'cash_eur', label: 'Gotovina u evrima (€) za ulaznice u nacionalne parkove i katune' },
            { id: 'offline_ok', label: 'Sačuvajte oflajn koordinate pre ulaska u kanjone i planine' },
          ],
        },
        general: {
          tipping: 'Zaokružite manji račun u evrima (€) u kafićima. Srdačan pozdrav uvek otvara vrata.',
          dress: 'Opuštena primorska elegancija i udobna obuća za šetnju.',
          items: [
            { id: 'hello_local', label: 'Lokalni pozdrav: Dobar dan i Hvala' },
            { id: 'cash_eur', label: 'Sitni evri (€) za čamce, parking i porodične radnje' },
            { id: 'battery', label: 'Puna baterija za oflajn mape i fotografije vidikovaca' },
          ],
        },
      },
    },
    es: {
      title: 'Preparación y Etiqueta Local',
      subtitle: countryId === 'montenegro'
        ? 'Consejos locales para la costa, el karst y las montañas de Montenegro'
        : 'Consejos locales para enclaves costeros e históricos del Adriático',
      tipping_label: 'Propinas y costumbre en euros (€)',
      dress_label: 'Vestimenta y comodidad',
      checklist_label: 'Pasos esenciales de preparación',
      completed_status: 'Preparado',
      not_completed: 'Por preparar',
      types: {
        gastronomy_clubbing: {
          tipping: 'Un 10% en euros (€) es habitual por un buen servicio en konobas y restaurantes; en cafés basta con redondear ligeramente.',
          dress: 'Adriático Smart Casual. Ropa fresca de lino de día y una capa ligera para la brisa costera nocturna.',
          items: [
            { id: 'cash_eur', label: 'Lleve billetes pequeños de euro (€) para konobas familiares, bodegas y propinas' },
            { id: 'confirm_res', label: 'Confirme con antelación mesa frente al mar o al atardecer' },
            { id: 'dress_chk', label: 'Lleve una chaqueta ligera para el aire nocturno de la costa o el cañón' },
          ],
        },
        history_culture: {
          tipping: 'No se espera en fortalezas ni museos. Para guías licenciados o patrones de barco, €5–€15 son muy apreciados.',
          dress: 'Hombros y rodillas cubiertos en monasterios (Ostrog, Reževići, Nuestra Señora de las Rocas). Calzado antideslizante para piedra caliza.',
          items: [
            { id: 'modest_attire', label: 'Lleve un pañuelo ligero para el interior de los monasterios' },
            { id: 'footwear', label: 'Calzado cómodo con buena suela para callejuelas de piedra y escalones de fortalezas' },
            { id: 'water_bottle', label: 'Agua potable y protección solar para murallas al aire libre' },
          ],
        },
        wellbeing_nature: {
          tipping: 'Para patrones privados, guías de rafting o montaña, €10–€20 en efectivo es costumbre tras excursiones de medio día o día completo.',
          dress: 'Ropa por capas. Durmitor y Lovćen suelen estar 12–15°C más frescos que la costa adriática.',
          items: [
            { id: 'layer_up', label: 'Lleve una capa cortavientos para pasos alpinos y paseos en barco' },
            { id: 'cash_eur', label: 'Efectivo en euros (€) para entradas a parques nacionales y katuns de montaña' },
            { id: 'offline_ok', label: 'Guarde coordenadas sin conexión antes de entrar en cañones o puertos de montaña' },
          ],
        },
        general: {
          tipping: 'Redondee pequeñas cuentas de café en euros (€). Un saludo cordial (“Dobar dan” / “Hvala”) siempre abre puertas.',
          dress: 'Smart casual costero relajado con protección solar y calzado cómodo.',
          items: [
            { id: 'hello_local', label: 'Tenga a mano saludos locales: Dobar dan y Hvala' },
            { id: 'cash_eur', label: 'Billetes pequeños de euro (€) para barcos, peajes y paradas rurales' },
            { id: 'battery', label: 'Batería cargada para mapas sin conexión y miradores panorámicos' },
          ],
        },
      },
    },
    de: {
      title: 'Vorbereitung & Lokale Etikette',
      subtitle: countryId === 'montenegro'
        ? 'Lokale Hinweise für Küste, Karst und Hochgebirge in Montenegro'
        : 'Lokale Hinweise für adriatische Küsten- und Kulturorte',
      tipping_label: 'Trinkgeld & Euro-Gepflogenheiten (€)',
      dress_label: 'Kleidung & Komfort',
      checklist_label: 'Wichtige Vorbereitungsschritte',
      completed_status: 'Vorbereitet',
      not_completed: 'Bereit zum Packen',
      types: {
        gastronomy_clubbing: {
          tipping: 'Etwa 10% in Euro (€) sind in Konobas und Restaurants bei gutem Service üblich; in Cafés rundet man leicht auf.',
          dress: 'Adriatisch Smart Casual. Luftiges Leinen tagsüber und eine leichte Jacke für die Abendbrise am Wasser.',
          items: [
            { id: 'cash_eur', label: 'Kleine Euro-Scheine (€) für Familien-Konobas, Weingüter und Trinkgeld mitführen' },
            { id: 'confirm_res', label: 'Tische am Wasser oder zum Sonnenuntergang rechtzeitig bestätigen' },
            { id: 'dress_chk', label: 'Leichte Abendjacke für Küsten- oder Schluchtluft einpacken' },
          ],
        },
        history_culture: {
          tipping: 'In Festungen und Museen nicht erwartet. Für private lizenzierte Guides oder Bootsskipper sind €5–€15 willkommen.',
          dress: 'Bedeckte Schultern und Knie in Klöstern (Ostrog, Reževići, Maria am Felsen). Griffige Schuhe für glatte Kalksteinstufen.',
          items: [
            { id: 'modest_attire', label: 'Leichtes Tuch zum Bedecken der Schultern für Klöster mitnehmen' },
            { id: 'footwear', label: 'Rutschfeste Schuhe für polierte Steingassen und Festungstreppen' },
            { id: 'water_bottle', label: 'Trinkwasser und Sonnenschutz für offene Festungsmauern einpacken' },
          ],
        },
        wellbeing_nature: {
          tipping: 'Für private Skipper, Rafting- oder Bergführer sind €10–€20 bar nach Halb- oder Ganztagestouren üblich.',
          dress: 'Zwiebellook. Im Durmitor und Lovćen ist es oft 12–15°C kühler als an der Adriaküste.',
          items: [
            { id: 'layer_up', label: 'Winddichte Schicht für Gebirgspässe und offene Bootsfahrten mitnehmen' },
            { id: 'cash_eur', label: 'Bargeld in Euro (€) für Nationalpark-Eingänge und Katun-Tafeln' },
            { id: 'offline_ok', label: 'Offline-Koordinaten vor Bergpässen und Schluchtstraßen speichern' },
          ],
        },
        general: {
          tipping: 'Kleine Café-Rechnungen in Euro (€) aufrunden. Ein freundliches „Dobar dan“ / „Hvala“ kommt stets gut an.',
          dress: 'Entspanntes Küsten-Smart-Casual mit Sonnenschutz und bequemen Schuhen.',
          items: [
            { id: 'hello_local', label: 'Lokale Begrüßungen parat halten: Dobar dan & Hvala' },
            { id: 'cash_eur', label: 'Kleine Euro-Scheine (€) für Boote, Parkplätze und kleine Läden' },
            { id: 'battery', label: 'Voller Akku für Offline-Karten und Bergpanoramen' },
          ],
        },
      },
    },
    ru: {
      title: 'Подготовка и местный этикет',
      subtitle: countryId === 'montenegro'
        ? 'Практические советы для побережья, карста и гор Черногории'
        : 'Практические советы для адриатического побережья и исторических мест',
      tipping_label: 'Чаевые и расчёты в евро (€)',
      dress_label: 'Одежда и комфорт',
      checklist_label: 'Основные шаги подготовки',
      completed_status: 'Готово',
      not_completed: 'Собрать с собой',
      types: {
        gastronomy_clubbing: {
          tipping: 'Около 10% в евро (€) принято оставлять за внимательный сервис в конобах и ресторанах; в кафе достаточно слегка округлить счёт.',
          dress: 'Адриатический Smart Casual. Лёгкий лён днём и тонкая накидка для вечернего бриза у воды.',
          items: [
            { id: 'cash_eur', label: 'Возьмите мелкие купюры евро (€) для семейных коноб, виноделен и чаевых' },
            { id: 'confirm_res', label: 'Заранее подтвердите столик у воды или к закату' },
            { id: 'dress_chk', label: 'Захватите лёгкую куртку для прохладного вечернего бриза' },
          ],
        },
        history_culture: {
          tipping: 'В крепостях и музеях не требуются. Частным лицензированным гидам или шкиперам приятно оставить €5–€15.',
          dress: 'Закрытые плечи и колени для монастырей (Острог, Режевичи, Богородица на Рифе). Удобная нескользящая обувь для каменных ступеней.',
          items: [
            { id: 'modest_attire', label: 'Возьмите лёгкий шарф или платок для входа в монастыри' },
            { id: 'footwear', label: 'Устойчивая обувь для гладких каменных улочек и ступеней крепостей' },
            { id: 'water_bottle', label: 'Питьевая вода и защита от солнца для открытых крепостных стен' },
          ],
        },
        wellbeing_nature: {
          tipping: 'Частным шкиперам, рафтинг-инструкторам и горным гидам принято оставлять €10–€20 наличными.',
          dress: 'Многослойная одежда: в Дурмиторе и Ловчене на 12–15°C прохладнее, чем на побережье.',
          items: [
            { id: 'layer_up', label: 'Возьмите ветровку для горных перевалов и прогулок на катере' },
            { id: 'cash_eur', label: 'Наличные евро (€) для входов в нацпарки и горных катунов' },
            { id: 'offline_ok', label: 'Сохраните офлайн-координаты перед поездкой в каньоны и горы' },
          ],
        },
        general: {
          tipping: 'В кафе округляйте небольшой счёт в евро (€). Тёплое приветствие («Dobar dan» / «Hvala») всегда ценится.',
          dress: 'Расслабленный прибрежный стиль, защита от солнца и удобная обувь.',
          items: [
            { id: 'hello_local', label: 'Полезные местные приветствия: Dobar dan и Hvala' },
            { id: 'cash_eur', label: 'Мелкие купюры евро (€) для лодок, парковок и сельских лавок' },
            { id: 'battery', label: 'Полный заряд телефона для офлайн-карт и горных панорам' },
          ],
        },
      },
    },
    zh: {
      title: '行前准备与当地礼仪',
      subtitle: countryId === 'montenegro'
        ? '专为黑山海岸、喀斯特地貌与高山行程打造的贴士'
        : '专为亚得里亚海沿岸与历史遗迹打造的贴士',
      tipping_label: '小费与欧元 (€) 习惯',
      dress_label: '着装与舒适建议',
      checklist_label: '行前必备清单',
      completed_status: '已就绪',
      not_completed: '待准备',
      types: {
        gastronomy_clubbing: {
          tipping: '在当地传统小馆 (Konoba) 和餐厅用餐，若服务周到建议留约 10% 欧元 (€) 小费；咖啡馆略微凑整即可。',
          dress: '亚得里亚海休闲优雅风：白天透气亚麻，傍晚海风微凉建议备一件轻薄外套。',
          items: [
            { id: 'cash_eur', label: '准备小面额欧元 (€) 现金，便于家庭小馆、酒窖消费及付小费' },
            { id: 'confirm_res', label: '提前确认海滨或日落景观餐位' },
            { id: 'dress_chk', label: '备一件轻薄外套应对海岸或峡谷晚风' },
          ],
        },
        history_culture: {
          tipping: '堡垒与博物馆无需小费；私人持证向导或船长可根据服务给予 €5–€15。',
          dress: '进入修道院（奥斯特罗格、雷热维奇、岩石圣母岛）需遮盖双肩与膝盖；石阶易滑请穿防滑步行鞋。',
          items: [
            { id: 'modest_attire', label: '随身带一条轻薄披肩以便进入修道院' },
            { id: 'footwear', label: '穿防滑舒适的步行鞋走古城石巷与堡垒石阶' },
            { id: 'water_bottle', label: '露天城墙区域请备饮用水与防晒用品' },
          ],
        },
        wellbeing_nature: {
          tipping: '私人船长、漂流向导或登山向导半日/全日行程后通常可给 €10–€20 欧元现金小费。',
          dress: '分层户外着装：杜米托尔与洛夫琴山区通常比海岸低 12–15°C。',
          items: [
            { id: 'layer_up', label: '高山垭口与敞篷游船请备防风外套' },
            { id: 'cash_eur', label: '备好欧元 (€) 现金用于国家公园门票与高山牧民餐桌' },
            { id: 'offline_ok', label: '进入峡谷和山路前提前保存离线导航坐标' },
          ],
        },
        general: {
          tipping: '咖啡馆小额账单可顺手凑整欧元 (€)。一句友善的 “Dobar dan” / “Hvala” 总能拉近距离。',
          dress: '清爽海岸休闲风，注意防晒并穿舒适步行鞋。',
          items: [
            { id: 'hello_local', label: '记住当地问候语：Dobar dan（你好）与 Hvala（谢谢）' },
            { id: 'cash_eur', label: '随身准备小面额欧元 (€) 用于游船、停车与乡村小店' },
            { id: 'battery', label: '保持手机电量充足以便使用离线地图与拍摄山海风光' },
          ],
        },
      },
    },
  };

  const croatiaContent = {
    en: {
      title: 'Concierge Preparation & Etiquette',
      subtitle: 'Tailored local guidance for Croatia’s Adriatic islands, heritage cities, and national parks',
      tipping_label: 'Croatian Tipping & EUR Custom',
      dress_label: 'Dress Code & Comfort',
      checklist_label: 'Essential Preparation Steps',
      completed_status: 'Prepared',
      not_completed: 'Ready to Pack',
      types: {
        gastronomy_clubbing: {
          tipping: '10% in Euros (€) is customary for attentive dining and konoba table service; round up slightly at waterfront cafés.',
          dress: 'Adriatic Smart Casual. Breathable linen by day, smart evening wear for Dubrovnik/Split/Rovinj, and a light layer for harbour breezes.',
          items: [
            { id: 'cash_eur', label: 'Carry small Euro (€) notes for family konobas, island olive mills, and gratuities' },
            { id: 'confirm_res', label: 'Confirm waterfront or sunset table seating ahead of peak hours' },
            { id: 'dress_chk', label: 'Pack a light evening layer for Adriatic or hilltop air' },
          ],
        },
        history_culture: {
          tipping: 'Not expected at city walls or museums. For private licensed guides or island skippers, €5–€15 is warmly appreciated.',
          dress: 'Covered shoulders and knees for cathedrals and churches (Dubrovnik, Split, Trogir, Zagreb). Grippy soles for polished limestone streets.',
          items: [
            { id: 'modest_attire', label: 'Bring a light scarf or cover-up for cathedral and church interiors' },
            { id: 'footwear', label: 'Wear grippy walking shoes for polished limestone streets and fortress stairs' },
            { id: 'water_bottle', label: 'Bring drinking water and sun protection for open walls and amphitheatres' },
          ],
        },
        wellbeing_nature: {
          tipping: 'For private skippers, national park guides, or truffle-hunt hosts, €10–€20 in cash is customary after half-day or full-day outings.',
          dress: 'Layered outdoor clothing. Plitvice Lakes and Mount Učka are often 8–12°C cooler than the Adriatic coast.',
          items: [
            { id: 'layer_up', label: 'Pack a windproof layer for island boats, Plitvice trails, and Mount Učka' },
            { id: 'cash_eur', label: 'Keep small Euro (€) notes ready for island piers, shuttles, and rural stops' },
            { id: 'offline_ok', label: 'Save offline coordinates and catamaran schedules before island crossings' },
          ],
        },
        general: {
          tipping: 'Round up small café bills in Euros (€). A warm local greeting (“Dobar dan” / “Bok” / “Hvala”) always opens doors.',
          dress: 'Relaxed Mediterranean smart casual with sun protection and comfortable walking shoes.',
          items: [
            { id: 'hello_local', label: 'Keep warm Croatian greetings handy: Dobar dan, Bok & Hvala' },
            { id: 'cash_eur', label: 'Keep small Euro (€) notes ready for ferries, parking, and family shops' },
            { id: 'battery', label: 'Keep your phone charged for offline maps and catamaran QR tickets' },
          ],
        },
      },
    },
    sr: {
      title: 'Priprema i lokalni bonton',
      subtitle: 'Praktični savjeti za hrvatske otoke, povijesne gradove i nacionalne parkove',
      tipping_label: 'Napojnice i plaćanje u eurima (€)',
      dress_label: 'Odijevanje i udobnost',
      checklist_label: 'Koraci za pripremu',
      completed_status: 'Spremno',
      not_completed: 'Za ponijeti',
      types: {
        gastronomy_clubbing: {
          tipping: 'Oko 10% u eurima (€) uobičajeno je za dobru uslugu u konobama i restoranima; u kafićima se račun blago zaokružuje.',
          dress: 'Jadranski smart casual. Lagana odjeća danju i tanji sloj za večeri uz rivu ili na istarskim brežuljcima.',
          items: [
            { id: 'cash_eur', label: 'Ponesite sitnije eure (€) za obiteljske konobe, uljare i napojnice' },
            { id: 'confirm_res', label: 'Potvrdite stol uz more ili za zalazak sunca unaprijed' },
            { id: 'dress_chk', label: 'Ponesite laganu jaknu za večernji povjetarac uz more' },
          ],
        },
        history_culture: {
          tipping: 'Nije očekivano na zidinama i u muzejima. Za privatne vodiče i skipere €5–€15 je lijep znak pažnje.',
          dress: 'Prikladna odjeća za katedrale i crkve (pokrivena ramena i koljena) te stabilna obuća za uglačani kamen.',
          items: [
            { id: 'modest_attire', label: 'Ponesite laganu maramu za ulazak u katedrale i crkve' },
            { id: 'footwear', label: 'Stabilna obuća za kamene ulice i stepenice gradskih zidina' },
            { id: 'water_bottle', label: 'Voda i zaštita od sunca za otvorene zidine i amfiteatre' },
          ],
        },
        wellbeing_nature: {
          tipping: 'Za privatne skipere, vodiče u nacionalnim parkovima i domaćine lova na tartufe uobičajeno je €10–€20 u gotovini.',
          dress: 'Slojevita odjeća — Plitvice i Učka često su 8–12°C svježiji od obale.',
          items: [
            { id: 'layer_up', label: 'Ponesite vjetrovku za brodove, Plitvice i uspon na Učku' },
            { id: 'cash_eur', label: 'Gotovina u eurima (€) za otočna pristaništa, parking i OPG-ove' },
            { id: 'offline_ok', label: 'Spremite oflajn koordinate i red plovidbe katamarana unaprijed' },
          ],
        },
        general: {
          tipping: 'Zaokružite manji račun u eurima (€) u kafićima. Srdačan pozdrav uvijek otvara vrata.',
          dress: 'Opuštena mediteranska elegancija i udobna obuća za šetnju.',
          items: [
            { id: 'hello_local', label: 'Lokalni pozdravi: Dobar dan, Bok i Hvala' },
            { id: 'cash_eur', label: 'Sitni euri (€) za trajekte, parking i obiteljske trgovine' },
            { id: 'battery', label: 'Puna baterija za oflajn karte i QR karte za katamaran' },
          ],
        },
      },
    },
    es: {
      title: 'Preparación y Etiqueta Local',
      subtitle: 'Consejos locales para las islas del Adriático, ciudades históricas y parques nacionales de Croacia',
      tipping_label: 'Propinas y costumbre en euros (€)',
      dress_label: 'Vestimenta y comodidad',
      checklist_label: 'Pasos esenciales de preparación',
      completed_status: 'Preparado',
      not_completed: 'Por preparar',
      types: {
        gastronomy_clubbing: {
          tipping: 'Un 10% en euros (€) es habitual por un buen servicio en konobas y restaurantes; en cafés basta con redondear ligeramente.',
          dress: 'Adriático Smart Casual. Lino fresco de día y una capa ligera para la brisa marina al anochecer.',
          items: [
            { id: 'cash_eur', label: 'Lleve billetes pequeños de euro (€) para konobas familiares, almazaras y propinas' },
            { id: 'confirm_res', label: 'Confirme con antelación mesa frente al mar o al atardecer' },
            { id: 'dress_chk', label: 'Lleve una chaqueta ligera para el aire nocturno costero o de colina' },
          ],
        },
        history_culture: {
          tipping: 'No se espera en murallas ni museos. Para guías licenciados o patrones de barco, €5–€15 son muy apreciados.',
          dress: 'Hombros y rodillas cubiertos en catedrales e iglesias (Dubrovnik, Split, Trogir, Zagreb). Suela antideslizante para piedra caliza pulida.',
          items: [
            { id: 'modest_attire', label: 'Lleve un pañuelo ligero para el interior de catedrales e iglesias' },
            { id: 'footwear', label: 'Calzado con buena suela para calles de piedra pulida y escaleras de murallas' },
            { id: 'water_bottle', label: 'Agua potable y protección solar para murallas y anfiteatros al aire libre' },
          ],
        },
        wellbeing_nature: {
          tipping: 'Para patrones privados, guías de parques nacionales o anfitriones de trufa, €10–€20 en efectivo es costumbre tras excursiones.',
          dress: 'Ropa por capas. Plitvice y el monte Učka suelen estar 8–12°C más frescos que la costa.',
          items: [
            { id: 'layer_up', label: 'Lleve una capa cortavientos para barcos insulares, Plitvice y el monte Učka' },
            { id: 'cash_eur', label: 'Efectivo en euros (€) para embarcaderos, aparcamientos y granjas locales' },
            { id: 'offline_ok', label: 'Guarde coordenadas sin conexión y horarios de catamarán antes de navegar' },
          ],
        },
        general: {
          tipping: 'Redondee pequeñas cuentas de café en euros (€). Un saludo cordial (“Dobar dan” / “Bok” / “Hvala”) siempre abre puertas.',
          dress: 'Smart casual mediterráneo relajado con protección solar y calzado cómodo.',
          items: [
            { id: 'hello_local', label: 'Tenga a mano saludos croatas: Dobar dan, Bok y Hvala' },
            { id: 'cash_eur', label: 'Billetes pequeños de euro (€) para ferris, aparcamientos y tiendas locales' },
            { id: 'battery', label: 'Batería cargada para mapas sin conexión y billetes QR de catamarán' },
          ],
        },
      },
    },
    de: {
      title: 'Vorbereitung & Lokale Etikette',
      subtitle: 'Lokale Hinweise für Kroatiens Adriainseln, historische Städte und Nationalparks',
      tipping_label: 'Trinkgeld & Euro-Gepflogenheiten (€)',
      dress_label: 'Kleidung & Komfort',
      checklist_label: 'Wichtige Vorbereitungsschritte',
      completed_status: 'Vorbereitet',
      not_completed: 'Bereit zum Packen',
      types: {
        gastronomy_clubbing: {
          tipping: 'Etwa 10% in Euro (€) sind in Konobas und Restaurants bei gutem Service üblich; in Cafés rundet man leicht auf.',
          dress: 'Adriatisch Smart Casual. Luftiges Leinen tagsüber und eine leichte Jacke für die Abendbrise am Hafen.',
          items: [
            { id: 'cash_eur', label: 'Kleine Euro-Scheine (€) für Familien-Konobas, Ölmühlen und Trinkgeld mitführen' },
            { id: 'confirm_res', label: 'Tische am Wasser oder zum Sonnenuntergang rechtzeitig bestätigen' },
            { id: 'dress_chk', label: 'Leichte Abendjacke für Küsten- oder Hügelluft einpacken' },
          ],
        },
        history_culture: {
          tipping: 'An Stadtmauern und Museen nicht erwartet. Für private lizenzierte Guides oder Skipper sind €5–€15 willkommen.',
          dress: 'Bedeckte Schultern und Knie in Kathedralen und Kirchen (Dubrovnik, Split, Trogir, Zagreb). Griffige Sohlen für polierten Kalkstein.',
          items: [
            { id: 'modest_attire', label: 'Leichtes Tuch zum Bedecken der Schultern für Kathedralen mitnehmen' },
            { id: 'footwear', label: 'Rutschfeste Schuhe für polierte Steingassen und Stadtmauertreppen' },
            { id: 'water_bottle', label: 'Trinkwasser und Sonnenschutz für offene Mauern und Amphitheater einpacken' },
          ],
        },
        wellbeing_nature: {
          tipping: 'Für private Skipper, Nationalpark-Guides oder Trüffel-Gastgeber sind €10–€20 bar nach Touren üblich.',
          dress: 'Zwiebellook. An den Plitvicer Seen und am Učka ist es oft 8–12°C kühler als an der Küste.',
          items: [
            { id: 'layer_up', label: 'Winddichte Schicht für Inselboote, Plitvice-Stege und den Berg Učka mitnehmen' },
            { id: 'cash_eur', label: 'Bargeld in Euro (€) für Häfen, Parkplätze und kleine Höfe mitnehmen' },
            { id: 'offline_ok', label: 'Offline-Koordinaten und Katamaran-Fahrpläne vor Inselüberfahrten speichern' },
          ],
        },
        general: {
          tipping: 'Kleine Café-Rechnungen in Euro (€) aufrunden. Ein freundliches „Dobar dan“ / „Bok“ / „Hvala“ kommt stets gut an.',
          dress: 'Entspanntes mediterranes Smart Casual mit Sonnenschutz und bequemen Schuhen.',
          items: [
            { id: 'hello_local', label: 'Kroatische Begrüßungen parat halten: Dobar dan, Bok & Hvala' },
            { id: 'cash_eur', label: 'Kleine Euro-Scheine (€) für Fähren, Parkplätze und Familienläden' },
            { id: 'battery', label: 'Voller Akku für Offline-Karten und Katamaran-QR-Tickets' },
          ],
        },
      },
    },
    ru: {
      title: 'Подготовка и местный этикет',
      subtitle: 'Практические советы для островов Адриатики, исторических городов и нацпарков Хорватии',
      tipping_label: 'Чаевые и расчёты в евро (€)',
      dress_label: 'Одежда и комфорт',
      checklist_label: 'Основные шаги подготовки',
      completed_status: 'Готово',
      not_completed: 'Собрать с собой',
      types: {
        gastronomy_clubbing: {
          tipping: 'Около 10% в евро (€) принято оставлять за внимательный сервис в конобах и ресторанах; в кафе достаточно слегка округлить счёт.',
          dress: 'Адриатический Smart Casual. Лёгкий лён днём и тонкая накидка для вечернего морского бриза.',
          items: [
            { id: 'cash_eur', label: 'Возьмите мелкие купюры евро (€) для семейных коноб, маслобоен и чаевых' },
            { id: 'confirm_res', label: 'Заранее подтвердите столик у воды или к закату' },
            { id: 'dress_chk', label: 'Захватите лёгкую куртку для прохладного вечернего бриза' },
          ],
        },
        history_culture: {
          tipping: 'На городских стенах и в музеях не требуются. Частным гидам или шкиперам приятно оставить €5–€15.',
          dress: 'Закрытые плечи и колени для соборов и церквей (Дубровник, Сплит, Трогир, Загреб). Нескользящая обувь для гладкого известняка.',
          items: [
            { id: 'modest_attire', label: 'Возьмите лёгкий шарф или накидку для входа в соборы и церкви' },
            { id: 'footwear', label: 'Устойчивая обувь для гладких каменных улочек и ступеней крепостных стен' },
            { id: 'water_bottle', label: 'Питьевая вода и защита от солнца для открытых стен и амфитеатров' },
          ],
        },
        wellbeing_nature: {
          tipping: 'Частным шкиперам, гидам нацпарков и организаторам охоты за трюфелями принято оставлять €10–€20 наличными.',
          dress: 'Многослойная одежда: на Плитвицких озёрах и горе Учка часто на 8–12°C прохладнее, чем на побережье.',
          items: [
            { id: 'layer_up', label: 'Возьмите ветровку для катеров, Плитвицких троп и горы Учка' },
            { id: 'cash_eur', label: 'Наличные евро (€) для причалов, парковок и сельских хозяйств' },
            { id: 'offline_ok', label: 'Сохраните офлайн-координаты и расписание катамаранов перед выходом в море' },
          ],
        },
        general: {
          tipping: 'В кафе округляйте небольшой счёт в евро (€). Тёплое приветствие («Dobar dan» / «Bok» / «Hvala») всегда ценится.',
          dress: 'Расслабленный средиземноморский стиль, защита от солнца и удобная обувь.',
          items: [
            { id: 'hello_local', label: 'Полезные хорватские приветствия: Dobar dan, Bok и Hvala' },
            { id: 'cash_eur', label: 'Мелкие купюры евро (€) для паромов, парковок и семейных лавок' },
            { id: 'battery', label: 'Полный заряд телефона для офлайн-карт и QR-билетов на катамаран' },
          ],
        },
      },
    },
    zh: {
      title: '行前准备与当地礼仪',
      subtitle: '专为克罗地亚亚得里亚海岛、历史古城与国家公园打造的贴士',
      tipping_label: '小费与欧元 (€) 习惯',
      dress_label: '着装与舒适建议',
      checklist_label: '行前必备清单',
      completed_status: '已就绪',
      not_completed: '待准备',
      types: {
        gastronomy_clubbing: {
          tipping: '在当地传统小馆 (Konoba) 和餐厅用餐，若服务周到建议留约 10% 欧元 (€) 小费；咖啡馆略微凑整即可。',
          dress: '亚得里亚海休闲优雅风：白天透气亚麻，傍晚海风微凉建议备一件轻薄外套。',
          items: [
            { id: 'cash_eur', label: '准备小面额欧元 (€) 现金，便于家庭小馆、橄榄油坊消费及付小费' },
            { id: 'confirm_res', label: '提前确认海滨或日落景观餐位' },
            { id: 'dress_chk', label: '备一件轻薄外套应对海岸或山城晚风' },
          ],
        },
        history_culture: {
          tipping: '城墙与博物馆无需小费；私人持证向导或海岛船长可根据服务给予 €5–€15。',
          dress: '进入大教堂与教堂（杜布罗夫尼克、斯普利特、特罗吉尔、萨格勒布）需遮盖双肩与膝盖；石街光滑请穿防滑鞋。',
          items: [
            { id: 'modest_attire', label: '随身带一条轻薄披肩以便进入大教堂与教堂' },
            { id: 'footwear', label: '穿防滑舒适的步行鞋走光滑石板街与城墙石阶' },
            { id: 'water_bottle', label: '露天城墙与古剧场请备饮用水与防晒用品' },
          ],
        },
        wellbeing_nature: {
          tipping: '私人船长、国家公园向导或松露猎人半日/全日行程后通常可给 €10–€20 欧元现金小费。',
          dress: '分层户外着装：普利特维采湖区与乌奇卡山通常比海岸低 8–12°C。',
          items: [
            { id: 'layer_up', label: '海岛游船、普利特维采步道与乌奇卡山请备防风外套' },
            { id: 'cash_eur', label: '备好欧元 (€) 现金用于码头、停车与乡村农场' },
            { id: 'offline_ok', label: '跨岛航行前提前保存离线导航坐标与快船时刻表' },
          ],
        },
        general: {
          tipping: '咖啡馆小额账单可顺手凑整欧元 (€)。一句友善的 “Dobar dan” / “Bok” / “Hvala” 总能拉近距离。',
          dress: '清爽地中海休闲风，注意防晒并穿舒适步行鞋。',
          items: [
            { id: 'hello_local', label: '记住克罗地亚问候语：Dobar dan（你好）、Bok（嗨）与 Hvala（谢谢）' },
            { id: 'cash_eur', label: '随身准备小面额欧元 (€) 用于渡轮、停车与家族小店' },
            { id: 'battery', label: '保持手机电量充足以便使用离线地图与快船电子票' },
          ],
        },
      },
    },
  };

  const hungaryContent = {
    en: {
      title: 'Concierge Preparation & Etiquette',
      subtitle: 'Tailored local guidance for Budapest thermal houses, Lake Balaton, and Hungary’s volcanic wine valleys',
      tipping_label: 'Hungarian Tipping & HUF Custom',
      dress_label: 'Dress Code & Comfort',
      checklist_label: 'Essential Preparation Steps',
      completed_status: 'Prepared',
      not_completed: 'Ready to Pack',
      types: {
        gastronomy_clubbing: {
          tipping: 'Check whether a 10–15% service charge (szervizdíj) is already included on the bill; if not, 10% in Forints (Ft) is customary for table service.',
          dress: 'Central European Smart Casual. Neat attire for classic Pest coffeehouses and fine dining; comfortable layers for cellar tastings.',
          items: [
            { id: 'cash_huf', label: 'Carry small Hungarian Forint (Ft) notes for market halls, village cellars, and gratuities (pay in HUF on card terminals)' },
            { id: 'confirm_res', label: 'Reserve classic Pest coffeehouses, Michelin-listed bistros, and Tokaj or Villány cellar tastings in advance' },
            { id: 'dress_chk', label: 'Pack a light sweater for cool underground volcanic wine cellars (10–12°C year-round)' },
          ],
        },
        history_culture: {
          tipping: 'Not expected at museums, castles, or Parliament. For private licensed guides or drivers, 2,000–5,000 HUF (€5–€15) is warmly appreciated.',
          dress: 'Covered shoulders and quiet respect inside St. Stephen’s Basilica, Matthias Church, Pannonhalma Archabbey, and Pécs Cathedral.',
          items: [
            { id: 'modest_attire', label: 'Bring a light scarf or cover-up for abbey and cathedral interiors' },
            { id: 'footwear', label: 'Wear comfortable walking shoes for Buda Castle cobblestones and hilltop fortresses' },
            { id: 'tickets_id', label: 'Keep Parliament or palace timed-entry QR tickets and photo ID ready' },
          ],
        },
        wellbeing_nature: {
          tipping: 'Not expected at thermal bath counters; for private wellness therapists, guides, or Puszta carriage hosts, 2,000–4,000 HUF is customary.',
          dress: 'Thermal baths require flip-flops (papucs), swimwear, and a towel; lap pools require a swimming cap. Layer up for Bükk forests and Hortobágy winds.',
          items: [
            { id: 'bath_kit', label: 'Pack swimwear, non-slip flip-flops, and a towel for Széchenyi, Rudas, or Lake Hévíz baths' },
            { id: 'layer_up', label: 'Bring a windproof layer for Balaton ferries, Hortobágy steppe, and Bükk trails' },
            { id: 'offline_ok', label: 'Save offline coordinates and BKK/MÁV transit tickets before heading outside Budapest' },
          ],
        },
        general: {
          tipping: 'Round up small café bills in HUF if no service fee is added. A warm “Jó napot” (Good day) or “Köszönöm” (Thank you) is always appreciated.',
          dress: 'Smart, comfortable Central European attire adapted to river breezes and cobblestone walks.',
          items: [
            { id: 'hello_local', label: 'Keep warm Hungarian greetings handy: Jó napot, Szia & Köszönöm' },
            { id: 'cash_huf', label: 'Always choose HUF (Ft) rather than home currency on ATMs and card terminals' },
            { id: 'battery', label: 'Keep your phone charged for BudapestGO tickets and offline regional maps' },
          ],
        },
      },
    },
    sr: {
      title: 'Priprema i lokalni bonton',
      subtitle: 'Praktični saveti za termalna kupatila, Balaton i vinske doline Mađarske',
      tipping_label: 'Napojnice i plaćanje u forintama (Ft)',
      dress_label: 'Odevanje i udobnost',
      checklist_label: 'Koraci za pripremu',
      completed_status: 'Spremno',
      not_completed: 'Za poneti',
      types: {
        gastronomy_clubbing: {
          tipping: 'Proverite da li je na računu već uračunat szervizdíj (10–15%); ako nije, uobičajeno je 10% napojnice u forintama.',
          dress: 'Srednjoevropski smart casual za budimpeštanske kafane i lagani sloj za hladne vinske podrume.',
          items: [
            { id: 'cash_huf', label: 'Ponesite sitnije forinte (Ft) za pijace, seoske podrume i napojnice' },
            { id: 'confirm_res', label: 'Rezervišite unapred poznate kafane i degustacije u Tokaju ili Vilanju' },
            { id: 'dress_chk', label: 'Ponesite džemper za vulkanske podrume (10–12°C tokom cele godine)' },
          ],
        },
        history_culture: {
          tipping: 'Nije uobičajeno u muzejima i Parlamentu; za privatnog vodiča 2.000–5.000 Ft je lep znak pažnje.',
          dress: 'Pristojna odeća za bazilike i opatiju Panonhalma i udobna obuća za kaldrmu Budimskog zamka.',
          items: [
            { id: 'modest_attire', label: 'Lagana marama za ulazak u crkve i opatije' },
            { id: 'footwear', label: 'Udobna obuća za kaldrmu i šetnju tvrđavama' },
            { id: 'tickets_id', label: 'Pripremite QR ulaznice za Parlament i lični dokument' },
          ],
        },
        wellbeing_nature: {
          tipping: 'Na blagajnama banja se ne ostavlja napojnica; za privatne vodiče i terapeute 2.000–4.000 Ft.',
          dress: 'Za termalne banje su obavezni kupaći, papuče i peškir (kapa za plivačke bazene).',
          items: [
            { id: 'bath_kit', label: 'Kupaći kostim, papuče i peškir za Sečenji, Rudaš ili Heviz' },
            { id: 'layer_up', label: 'Vetrovka za brodove na Balatonu, Hortobađ i šume Bika' },
            { id: 'offline_ok', label: 'Sačuvajte oflajn mape i vozne karte van Budimpešte' },
          ],
        },
        general: {
          tipping: 'Uvek birajte naplatu u HUF (Ft) na kartičnim terminalima. Pozdrav „Jó napot” i „Köszönöm” uvek otvaraju vrata.',
          dress: 'Udoban gradski stil prilagođen šetnji pored Dunava i promenljivom vremenu.',
          items: [
            { id: 'hello_local', label: 'Korisni pozdravi: Jó napot (dobar dan), Szia (ćao) i Köszönöm (hvala)' },
            { id: 'cash_huf', label: 'Na bankomatu i POS terminalu uvek birajte naplatu u HUF (Ft)' },
            { id: 'battery', label: 'Napunjen telefon za BudapestGO karte i oflajn navigaciju' },
          ],
        },
      },
    },
    hu: {
      title: 'Felkészülés és helyi etikett',
      subtitle: 'Gyakorlati útmutató a budapesti gyógyfürdőkhöz, a Balatonhoz és Magyarország borvidékeihez',
      tipping_label: 'Borravaló és forint (Ft) szokások',
      dress_label: 'Öltözködés és kényelem',
      checklist_label: 'Alapvető előkészületek',
      completed_status: 'Elkészítve',
      not_completed: 'Bepakolásra vár',
      types: {
        gastronomy_clubbing: {
          tipping: 'Ellenőrizze, hogy a számla tartalmaz-e már 10–15% szervizdíjat; ha nem, az asztali kiszolgálásnál ~10% borravaló szokásos forintban.',
          dress: 'Közép-európai smart casual. Ápolt öltözék a klasszikus pesti kávéházakba, és kényelmes réteges ruházat a borospincékbe.',
          items: [
            { id: 'cash_huf', label: 'Tartson magánál kisebb forint (Ft) címleteket piacokra, falusi pincékbe és borravalóra (terminálon mindig HUF-ban fizessen)' },
            { id: 'confirm_res', label: 'Foglaljon előre a történelmi kávéházakba, bisztrókba és tokaji vagy villányi borkóstolókra' },
            { id: 'dress_chk', label: 'Vigyen könnyű pulóvert a hűvös, egész évben 10–12 °C-os vulkanikus borospincékbe' },
          ],
        },
        history_culture: {
          tipping: 'Múzeumokban, várakban és a Parlamentben nem szokásos; privát idegenvezetőknek vagy sofőröknek 2 000–5 000 Ft szép gesztus.',
          dress: 'Takart váll és halk tisztelet a Szent István-bazilikában, a Mátyás-templomban, Pannonhalmán és a pécsi székesegyházban.',
          items: [
            { id: 'modest_attire', label: 'Vigyen könnyű sálat vagy kendőt az apátságok és székesegyházak látogatásához' },
            { id: 'footwear', label: 'Viseljen kényelmes sétacipőt a Budai Vár macskaköveire és várhegyeire' },
            { id: 'tickets_id', label: 'Tartsa kéznél a parlamenti vagy kastélybelépő QR-kódját és fényképes igazolványát' },
          ],
        },
        wellbeing_nature: {
          tipping: 'A fürdőpénztáraknál nem várnak borravalót; privát terapeutáknak, vezetőknek vagy pusztai fogathajtóknak 2 000–4 000 Ft szokásos.',
          dress: 'A gyógyfürdőkben kötelező a papucs, fürdőruha és törölköző; az úszómedencékben úszósapka szükséges. A Bükkben és a Hortobágyon öltözzön rétegesen.',
          items: [
            { id: 'bath_kit', label: 'Csomagoljon fürdőruhát, csúszásmentes papucsot és törölközőt a Széchenyi, Rudas vagy Hévízi-tó fürdőzéshez' },
            { id: 'layer_up', label: 'Vigyen szélálló réteget a balatoni kompokra, a Hortobágyra és a bükki túrákra' },
            { id: 'offline_ok', label: 'Mentse le offline a koordinátákat és a MÁV / BudapestGO jegyeket vidéki kirándulás előtt' },
          ],
        },
        general: {
          tipping: 'Ha nincs szervizdíj a számlán, kisebb kávéházi összegeknél kerekítsen forintban. A „Jó napot!” és „Köszönöm!” mindig mosolyt vált ki.',
          dress: 'Ápolt, kényelmes városi öltözék a Duna-parti sétákhoz és változékony időjáráshoz.',
          items: [
            { id: 'hello_local', label: 'Hasznos magyar üdvözlések: Jó napot!, Szia! és Köszönöm!' },
            { id: 'cash_huf', label: 'ATM-nél és kártyaterminálon mindig HUF (Ft) elszámolást válasszon' },
            { id: 'battery', label: 'Tartsa feltöltve a telefonját a BudapestGO jegyekhez és offline térképekhez' },
          ],
        },
      },
    },
    es: {
      title: 'Preparación y Etiqueta Local',
      subtitle: 'Guía práctica para balnearios termales, el lago Balaton y las regiones vinícolas de Hungría',
      tipping_label: 'Propinas y Costumbre en Forintos (Ft)',
      dress_label: 'Vestimenta y Comodidad',
      checklist_label: 'Pasos Esenciales de Preparación',
      completed_status: 'Preparado',
      not_completed: 'Pendiente',
      types: {
        gastronomy_clubbing: {
          tipping: 'Comprueba si el cargo de servicio (szervizdíj, 10–15%) ya figura en la cuenta; si no, deja un 10% en forintos.',
          dress: 'Elegante informal centroeuropeo; añade una prenda ligera para las bodegas subterráneas.',
          items: [
            { id: 'cash_huf', label: 'Lleva billetes pequeños de forintos (Ft) para mercados y bodegas familiares' },
            { id: 'confirm_res', label: 'Reserva con antelación cafés clásicos y catas en Tokaj o Villány' },
            { id: 'dress_chk', label: 'Lleva jersey ligero para las bodegas volcánicas (10–12°C todo el año)' },
          ],
        },
        history_culture: {
          tipping: 'No se espera en museos ni en el Parlamento; para guías privados, 2.000–5.000 Ft son bien recibidos.',
          dress: 'Hombros cubiertos en basílicas y en la Abadía de Pannonhalma; calzado cómodo para el adoquín.',
          items: [
            { id: 'modest_attire', label: 'Pañuelo ligero para visitar abadías y basílicas' },
            { id: 'footwear', label: 'Calzado cómodo para el barrio del Castillo de Buda y fortalezas' },
            { id: 'tickets_id', label: 'Ten a mano tus entradas QR y documento de identidad' },
          ],
        },
        wellbeing_nature: {
          tipping: 'No se deja propina en taquillas termales; 2.000–4.000 Ft para guías o terapeutas privados.',
          dress: 'Chanclas antideslizantes, bañador y toalla para los balnearios; gorro en piscinas de nado.',
          items: [
            { id: 'bath_kit', label: 'Bañador, chanclas y toalla para Széchenyi, Rudas o el lago Hévíz' },
            { id: 'layer_up', label: 'Cortavientos para ferris en Balaton, Hortobágy y los montes Bükk' },
            { id: 'offline_ok', label: 'Guarda mapas sin conexión y billetes de tren antes de salir de Budapest' },
          ],
        },
        general: {
          tipping: 'Elige siempre cobrar en HUF (Ft) al pagar con tarjeta. Un “Jó napot” o “Köszönöm” siempre se agradece.',
          dress: 'Estilo cómodo y cuidado para pasear junto al Danubio.',
          items: [
            { id: 'hello_local', label: 'Saludos útiles: Jó napot (buenos días), Szia (hola) y Köszönöm (gracias)' },
            { id: 'cash_huf', label: 'Paga siempre en HUF (Ft) en datáfonos y cajeros' },
            { id: 'battery', label: 'Teléfono cargado para BudapestGO y mapas sin conexión' },
          ],
        },
      },
    },
    de: {
      title: 'Vorbereitung & Lokale Etikette',
      subtitle: 'Praxistipps für Budapester Thermalbäder, den Balaton und Ungarns Vulkanwein-Täler',
      tipping_label: 'Trinkgeld & Forint-Praxis (Ft)',
      dress_label: 'Kleidung & Komfort',
      checklist_label: 'Wichtige Vorbereitungsschritte',
      completed_status: 'Vorbereitet',
      not_completed: 'Einpacken',
      types: {
        gastronomy_clubbing: {
          tipping: 'Prüfen Sie, ob bereits 10–15% Servicegebühr (szervizdíj) auf der Rechnung stehen; sonst sind ca. 10% in Forint üblich.',
          dress: 'Mitteleuropäisch Smart Casual; für kühle Vulkankeller (10–12°C) eine leichte Jacke mitnehmen.',
          items: [
            { id: 'cash_huf', label: 'Kleine Forint-Scheine (Ft) für Markthallen und Familienkeller bereithalten' },
            { id: 'confirm_res', label: 'Kaffeehäuser sowie Verkostungen in Tokaj oder Villány vorab reservieren' },
            { id: 'dress_chk', label: 'Leichten Pullover für ganzjährig kühle Weinkeller einpacken' },
          ],
        },
        history_culture: {
          tipping: 'In Museen und im Parlament nicht üblich; für private lizenzierte Guides sind 2.000–5.000 Ft angemessen.',
          dress: 'Bedeckte Schultern in Basiliken und in der Erzabtei Pannonhalma; gutes Schuhwerk für Kopfsteinpflaster.',
          items: [
            { id: 'modest_attire', label: 'Leichtes Tuch für Kirchen- und Abteibesuche mitnehmen' },
            { id: 'footwear', label: 'Bequeme Schuhe für das Burgviertel Buda und historische Altstädte' },
            { id: 'tickets_id', label: 'Zeitfenster-Tickets für das Parlament und Lichtbildausweis bereithalten' },
          ],
        },
        wellbeing_nature: {
          tipping: 'An Thermalbad-Kassen unüblich; für private Guides oder Masseure 2.000–4.000 Ft.',
          dress: 'Badeschuhe (Papucs), Badekleidung und Handtuch sind in Thermalbädern Pflicht; im Schwimmbecken Badekappe.',
          items: [
            { id: 'bath_kit', label: 'Badekleidung, rutschfeste Badeschuhe und Handtuch für Széchenyi, Rudas oder Hévíz' },
            { id: 'layer_up', label: 'Windjacke für Balaton-Fähren, die Hortobágy-Puszta und das Bükk-Gebirge' },
            { id: 'offline_ok', label: 'Offline-Karten und Bahntickets vor Ausflügen außerhalb Budapests sichern' },
          ],
        },
        general: {
          tipping: 'An Kartenterminals stets in HUF (Ft) zahlen. Ein freundliches „Jó napot“ oder „Köszönöm“ wird geschätzt.',
          dress: 'Gepflegter, bequemer Freizeitstil für Donau-Spaziergänge.',
          items: [
            { id: 'hello_local', label: 'Nützliche Grüße: Jó napot (Guten Tag), Szia (Hallo) & Köszönöm (Danke)' },
            { id: 'cash_huf', label: 'Bei Kartenzahlung und am Geldautomaten immer HUF (Ft) wählen' },
            { id: 'battery', label: 'Handy für BudapestGO-Tickets und Offline-Karten geladen halten' },
          ],
        },
      },
    },
    ru: {
      title: 'Подготовка и местный этикет',
      subtitle: 'Практические советы для термальных купален, Балатона и винных долин Венгрии',
      tipping_label: 'Чаевые и расчёты в форинтах (Ft)',
      dress_label: 'Дресс-код и комфорт',
      checklist_label: 'Основные шаги подготовки',
      completed_status: 'Готово',
      not_completed: 'Подготовить',
      types: {
        gastronomy_clubbing: {
          tipping: 'Проверьте, включён ли сбор за обслуживание (szervizdíj 10–15%) в счёт; если нет, принято оставлять около 10% в форинтах.',
          dress: 'Элегантный повседневный стиль для кофеен Пешта и тёплая кофта для прохладных винных погребов.',
          items: [
            { id: 'cash_huf', label: 'Возьмите мелкие форинты (Ft) для рынков и семейных винных погребов' },
            { id: 'confirm_res', label: 'Заранее бронируйте исторические кофейни и дегустации в Токае и Виллани' },
            { id: 'dress_chk', label: 'Возьмите лёгкий свитер для вулканических погребов (10–12°C круглый год)' },
          ],
        },
        history_culture: {
          tipping: 'В музеях и Парламенте не принято; частным гидам обычно оставляют 2 000–5 000 Ft.',
          dress: 'Закрытые плечи в базиликах и аббатстве Паннонхальма; удобная обувь для брусчатки Буды.',
          items: [
            { id: 'modest_attire', label: 'Лёгкий шарф для посещения соборов и аббатств' },
            { id: 'footwear', label: 'Удобная обувь для брусчатки Будайской крепости и старинных улиц' },
            { id: 'tickets_id', label: 'Подготовьте QR-билеты в Парламент и удостоверение личности' },
          ],
        },
        wellbeing_nature: {
          tipping: 'В кассах купален чаевые не оставляют; для частных гидов и массажистов — 2 000–4 000 Ft.',
          dress: 'В купальни обязательно возьмите тапочки (papucs), купальник и полотенце; для дорожек нужна шапочка.',
          items: [
            { id: 'bath_kit', label: 'Купальник, нескользящие тапочки и полотенце для Сечени, Рудаш или Хевиза' },
            { id: 'layer_up', label: 'Ветровка для паромов на Балатоне, пусты Хортобадь и гор Бюкк' },
            { id: 'offline_ok', label: 'Сохраните офлайн-карты и билеты на поезд перед поездкой за пределы Будапешта' },
          ],
        },
        general: {
          tipping: 'На терминалах всегда выбирайте списание в HUF (Ft). Приветствие «Jó napot» и «Köszönöm» всегда ценят.',
          dress: 'Удобный городской стиль для прогулок вдоль Дуная.',
          items: [
            { id: 'hello_local', label: 'Полезные слова: Jó napot (добрый день), Szia (привет) и Köszönöm (спасибо)' },
            { id: 'cash_huf', label: 'Всегда выбирайте оплату в HUF (Ft) на терминалах и в банкоматах' },
            { id: 'battery', label: 'Заряженный телефон для билетов BudapestGO и офлайн-карт' },
          ],
        },
      },
    },
    zh: {
      title: '行前准备与当地礼仪',
      subtitle: '专为布达佩斯温泉浴场、巴拉顿湖与匈牙利火山酒谷打造的贴士',
      tipping_label: '小费与福林 (Ft) 习惯',
      dress_label: '着装与舒适建议',
      checklist_label: '行前必备清单',
      completed_status: '已就绪',
      not_completed: '待准备',
      types: {
        gastronomy_clubbing: {
          tipping: '结账前请查看账单是否已含 10–15% 服务费 (szervizdíj)；若未包含，餐桌服务通常留约 10% 福林小费。',
          dress: '中欧休闲优雅风：佩斯老咖啡馆着装得体，探访地下酒窖备一件轻薄保暖外套。',
          items: [
            { id: 'cash_huf', label: '准备小面额福林 (Ft) 现金用于大市场、乡村酒窖及小费' },
            { id: 'confirm_res', label: '提前预订老牌咖啡馆及托卡伊或维拉尼酒窖品鉴' },
            { id: 'dress_chk', label: '备一件轻薄毛衣应对常年 10–12°C 的火山岩酒窖' },
          ],
        },
        history_culture: {
          tipping: '博物馆与国会大厦无需小费；私人持证向导或司机可根据服务给予 2,000–5,000 福林。',
          dress: '进入圣伊什特万圣殿、马加什教堂与潘农哈尔姆修道院请遮盖双肩；布达城堡石路建议穿舒适步行鞋。',
          items: [
            { id: 'modest_attire', label: '随身带一条轻薄披肩以便进入教堂与修道院' },
            { id: 'footwear', label: '穿舒适步行鞋走布达城堡石板街与古城步道' },
            { id: 'tickets_id', label: '备好国会大厦或宫殿的定时电子门票与身份证件' },
          ],
        },
        wellbeing_nature: {
          tipping: '温泉浴场售票处无需小费；私人向导、理疗师或草原马车夫通常可给 2,000–4,000 福林。',
          dress: '温泉浴场必备泳衣、防滑拖鞋 (papucs) 和浴巾，标准泳池需戴泳帽；巴拉顿与比克山区备防风层。',
          items: [
            { id: 'bath_kit', label: '前往塞切尼、鲁达什或黑维兹温泉请带好泳衣、防滑拖鞋与毛巾' },
            { id: 'layer_up', label: '巴拉顿渡轮、霍尔托巴吉草原与比克林区请备防风外套' },
            { id: 'offline_ok', label: '离开布达佩斯前保存离线地图与火车电子车票' },
          ],
        },
        general: {
          tipping: '刷卡或取现时请始终选择以福林 (HUF / Ft) 结算。一句友善的 “Jó napot” 或 “Köszönöm” 总能赢得微笑。',
          dress: '舒适得体的城市休闲风，适合多瑙河畔漫步。',
          items: [
            { id: 'hello_local', label: '记住匈牙利问候语：Jó napot（您好）、Szia（你好）与 Köszönöm（谢谢）' },
            { id: 'cash_huf', label: '在 POS 机和 ATM 始终选择以福林 (HUF) 结算避免动态汇率加价' },
            { id: 'battery', label: '保持手机电量充足以便使用 BudapestGO 交通票与离线地图' },
          ],
        },
      },
    },
  };

  const turkeyContent = {
    en: {
      title: 'Concierge Preparation & Etiquette',
      subtitle: 'Tailored local guidance for Istanbul, Cappadocia, the Aegean, and Turkey’s Turquoise Coast',
      tipping_label: 'Local Tipping & Turkish Lira (₺ / TRY)',
      dress_label: 'Dress Code, Mosques & Comfort',
      checklist_label: 'Essential Preparation Steps',
      completed_status: 'Prepared',
      not_completed: 'Ready to Pack',
      types: {
        gastronomy_clubbing: {
          tipping: '5–10% in Turkish Lira (₺ / TRY) is customary for attentive meyhane and restaurant service; round up slightly at tea houses and lokantas.',
          dress: 'Refined Istanbul or coastal smart casual. Breathable linen for Aegean evenings and a light shawl for Bosphorus breezes.',
          items: [
            { id: 'cash_try', label: 'Carry small Turkish Lira (₺ / TRY) notes for lokantas, tea houses, and table tips' },
            { id: 'confirm_res', label: 'Confirm Bosphorus waterfront or rooftop sunset reservations ahead of peak hours' },
            { id: 'pay_try', label: 'Always choose Turkish Lira (TRY) when paying by card to avoid dynamic currency markup' },
          ],
        },
        history_culture: {
          tipping: 'Not expected at museums or archaeological sites. For private licensed Turkish guides, ₺300–₺800 (or €10–€20) is warmly appreciated.',
          dress: 'Active mosques require covered shoulders and knees, shoes removed at the doorway, and a light headscarf for women. Wear grippy shoes for marble and cobblestones.',
          items: [
            { id: 'modest_attire', label: 'Bring a light headscarf or shawl and easy slip-off shoes for mosque interiors' },
            { id: 'footwear', label: 'Wear non-slip walking shoes for Sultanahmet cobblestones and Ephesus marble' },
            { id: 'water_sun', label: 'Pack water and sun protection for open ancient ruins and Ottoman courtyards' },
          ],
        },
        wellbeing_nature: {
          tipping: 'For historic hammam attendants (tellak / natır), 10–15% in cash is customary; for Cappadocia pilots or gulet crew, ₺300–₺700 is appreciated.',
          dress: 'Historic hammams provide a traditional peştemal wrap (bring swimwear if preferred). Pack a warm windproof layer for Cappadocia sunrise valleys.',
          items: [
            { id: 'layer_up', label: 'Pack a dawn jacket for Cappadocia valleys and open Bosphorus or Kekova boats' },
            { id: 'hammam_kit', label: 'Bring swimwear and flip-flops if visiting a historic hammam or thermal spring' },
            { id: 'offline_ok', label: 'Save offline coordinates before exploring Anatolian canyons or coastal coves' },
          ],
        },
        general: {
          tipping: 'Always settle POS terminals and ATMs in Turkish Lira (TRY). Warm greetings (“Merhaba” / “Teşekkür ederim”) always open doors.',
          dress: 'Smart, breathable urban or coastal layers with comfortable walking shoes.',
          items: [
            { id: 'hello_local', label: 'Keep warm Turkish greetings handy: Merhaba (Hello) & Teşekkür ederim (Thank you)' },
            { id: 'cash_try', label: 'Keep small TRY notes and an Istanbulkart ready for ferries, trams, and bazaars' },
            { id: 'battery', label: 'Keep your phone charged for MuseumPass QR codes, BiTaksi, and offline maps' },
          ],
        },
      },
    },
    sr: {
      title: 'Priprema i lokalni bonton',
      subtitle: 'Praktični saveti za Istanbul, Kapadokiju, Egej i Tirkiznu obalu Turske',
      tipping_label: 'Napojnice i plaćanje u turskim lirama (₺ / TRY)',
      dress_label: 'Oblačenje, džamije i udobnost',
      checklist_label: 'Koraci za pripremu',
      completed_status: 'Spremno',
      not_completed: 'Za poneti',
      types: {
        gastronomy_clubbing: {
          tipping: '5–10% u turskim lirama (₺ / TRY) je uobičajeno u restoranima i mejhanama; u čajdžinicama i lokantama račun se blago zaokružuje.',
          dress: 'Prefinjeni istanbulski ili primorski smart casual. Lagana garderoba i tanji šal za večernji povetarac kraj Bosfora.',
          items: [
            { id: 'cash_try', label: 'Ponesite sitnije turske lire (₺ / TRY) za lokante, čajdžinice i napojnice' },
            { id: 'confirm_res', label: 'Potvrdite sto uz Bosfor ili na krovnoj terasi unapred' },
            { id: 'pay_try', label: 'Na terminalu uvek birajte naplatu u TRY radi najboljeg kursa' },
          ],
        },
        history_culture: {
          tipping: 'Nije očekivano u muzejima. Za privatnog licenciranog vodiča ₺300–₺800 (ili €10–€20) je lep znak pažnje.',
          dress: 'Za aktivne džamije obavezna su pokrivena ramena i kolena, izuvanje na ulazu i lagana marama za žene. Stabilna obuća za mermer i kaldrmu.',
          items: [
            { id: 'modest_attire', label: 'Ponesite laganu maramu i obuću koja se lako izuva za ulazak u džamije' },
            { id: 'footwear', label: 'Stabilna obuća za kaldrmu Sultanahmeta i mermerne ulice Efesa' },
            { id: 'water_sun', label: 'Voda i zaštita od sunca za otvorena antička nalazišta' },
          ],
        },
        wellbeing_nature: {
          tipping: 'U istorijskom hamamu uobičajeno je 10–15% u gotovini osoblju; za posadu broda ili vodiče u Kapadokiji ₺300–₺700.',
          dress: 'U hamamu dobijate peštemal (ponesite kupaći po želji). Za zoru u Kapadokiji ponesite topliji sloj protiv vetra.',
          items: [
            { id: 'layer_up', label: 'Ponesite jutarnju jaknu za Kapadokiju i otvorene brodove na Bosforu ili Kekovi' },
            { id: 'hammam_kit', label: 'Kupaći kostim i papuče za istorijski hamam ili termalne izvore' },
            { id: 'offline_ok', label: 'Sačuvajte oflajn koordinate pre ulaska u doline Anadolije i uvale' },
          ],
        },
        general: {
          tipping: 'Na karticama uvek birajte turske lire (TRY). Srdačan pozdrav („Merhaba“ / „Teşekkür ederim“) uvek nailazi na osmeh.',
          dress: 'Udobna, prozračna slojevita garderoba i kvalitetna obuća za šetnju.',
          items: [
            { id: 'hello_local', label: 'Lokalni pozdravi: Merhaba (Zdravo) i Teşekkür ederim (Hvala)' },
            { id: 'cash_try', label: 'Sitnije lire i Istanbulkart za trajekte, tramvaje i bazare' },
            { id: 'battery', label: 'Puna baterija za elektronske ulaznice, BiTaksi i oflajn mape' },
          ],
        },
      },
    },
    hu: {
      title: 'Felkészülés és helyi etikett',
      subtitle: 'Helyi útmutató Isztambulhoz, Kappadókiához, az Égei- és a Türkiz-parthoz',
      tipping_label: 'Borravaló és török líra (₺ / TRY)',
      dress_label: 'Öltözködés, mecsetek és kényelem',
      checklist_label: 'Alapvető felkészülési lépések',
      completed_status: 'Felkészülve',
      not_completed: 'Bepakolásra kész',
      types: {
        gastronomy_clubbing: {
          tipping: 'Éttermekben és meyhane helyeken 5–10% borravaló szokásos török lírában (₺ / TRY); teázókban és lokantákban elég kerekíteni.',
          dress: 'Kifinomult városi vagy tengerparti smart casual; a Boszporusz esti szellőjéhez érdemes könnyű kendőt hozni.',
          items: [
            { id: 'cash_try', label: 'Tartson kis címletű török lírát (₺ / TRY) lokantákhoz, teázókhoz és borravalóhoz' },
            { id: 'confirm_res', label: 'Boszporusz-parti vagy tetőteraszos asztalt foglaljon előre' },
            { id: 'pay_try', label: 'Kártyás fizetésnél mindig válassza a TRY elszámolást' },
          ],
        },
        history_culture: {
          tipping: 'Múzeumokban nem elvárt; engedéllyel rendelkező privát idegenvezetőknek ₺300–₺800 (vagy €10–€20) kedves gesztus.',
          dress: 'Működő mecsetekben fedett váll és térd, cipőlevétel a bejáratnál, hölgyeknek könnyű fejkendő szükséges. Csúszásmentes cipő javasolt.',
          items: [
            { id: 'modest_attire', label: 'Vigyen könnyű fejkendőt és könnyen levehető cipőt a mecsetekhez' },
            { id: 'footwear', label: 'Kényelmes, jól tapadó cipő Sultanahmet és Epheszosz köveihez' },
            { id: 'water_sun', label: 'Ivóvíz és napvédelem a szabadtéri antik romokhoz' },
          ],
        },
        wellbeing_nature: {
          tipping: 'Történelmi hammamban 10–15% készpénzes borravaló szokásos; kappadókiai vezetőknek vagy hajószemélyzetnek ₺300–₺700 ajánlott.',
          dress: 'A hammam biztosít peştemal kendőt (fürdőruhát igény szerint hozzon). Kappadókia hajnali völgyeihez meleg szélálló réteg kell.',
          items: [
            { id: 'layer_up', label: 'Csomagoljon hajnali kabátot Kappadókiához és a nyílt tengeri hajóutakhoz' },
            { id: 'hammam_kit', label: 'Fürdőruha és papucs történelmi hammamhoz vagy hőforrásokhoz' },
            { id: 'offline_ok', label: 'Mentsen offline térképet anatóliai völgyek és eldugott öblök előtt' },
          ],
        },
        general: {
          tipping: 'A POS terminálokon mindig török lírát (TRY) válasszon. Egy kedves „Merhaba” vagy „Teşekkür ederim” mindenhol örömet szerez.',
          dress: 'Szellős, réteges városi vagy tengerparti öltözet kényelmes sétacipővel.',
          items: [
            { id: 'hello_local', label: 'Hasznos török kifejezések: Merhaba (Szia) és Teşekkür ederim (Köszönöm)' },
            { id: 'cash_try', label: 'Kis címletű TRY és Istanbulkart kompokhoz, villamosokhoz és bazárokhoz' },
            { id: 'battery', label: 'Feltöltött telefon a digitális belépőkhöz, BiTaksihoz és offline térképekhez' },
          ],
        },
      },
    },
    es: {
      title: 'Preparación y Etiqueta Local',
      subtitle: 'Consejos locales para Estambul, Capadocia, el Egeo y la Costa Turquesa',
      tipping_label: 'Propinas y Lira Turca (₺ / TRY)',
      dress_label: 'Vestimenta, Mezquitas y Comodidad',
      checklist_label: 'Pasos esenciales de preparación',
      completed_status: 'Preparado',
      not_completed: 'Por preparar',
      types: {
        gastronomy_clubbing: {
          tipping: 'Un 5–10% en liras turcas (₺ / TRY) es habitual en restaurantes y meyhanes; en teterías y lokantas basta con redondear.',
          dress: 'Smart casual urbano o costero. Lino fresco de día y un chal ligero para la brisa nocturna del Bósforo.',
          items: [
            { id: 'cash_try', label: 'Lleve billetes pequeños en liras turcas (₺ / TRY) para lokantas, té y propinas' },
            { id: 'confirm_res', label: 'Confirme con antelación mesas junto al Bósforo o en terrazas al atardecer' },
            { id: 'pay_try', label: 'Seleccione siempre TRY al pagar con tarjeta para evitar sobrecargos de cambio' },
          ],
        },
        history_culture: {
          tipping: 'No se espera en museos ni ruinas. Para guías privados con licencia, ₺300–₺800 (o €10–€20) es muy apreciado.',
          dress: 'Las mezquitas activas requieren hombros y rodillas cubiertos, descalzarse en la entrada y pañuelo ligero para mujeres.',
          items: [
            { id: 'modest_attire', label: 'Lleve un pañuelo ligero y calzado fácil de quitar para entrar en mezquitas' },
            { id: 'footwear', label: 'Calzado antideslizante para adoquines de Sultanahmet y mármol de Éfeso' },
            { id: 'water_sun', label: 'Agua y protección solar para yacimientos antiguos al aire libre' },
          ],
        },
        wellbeing_nature: {
          tipping: 'En hammams históricos es costumbre dejar 10–15% en efectivo; para pilotos en Capadocia o tripulación de goleta, ₺300–₺700.',
          dress: 'Los hammams entregan peştemal tradicional. Lleve cortavientos abrigado para el amanecer en los valles de Capadocia.',
          items: [
            { id: 'layer_up', label: 'Lleve chaqueta de madrugada para Capadocia y barcos en el Bósforo o Kekova' },
            { id: 'hammam_kit', label: 'Bañador y chanclas si planea visitar un hammam histórico o aguas termales' },
            { id: 'offline_ok', label: 'Guarde coordenadas sin conexión antes de rutas por Anatolia o calas' },
          ],
        },
        general: {
          tipping: 'Pague siempre en TRY en terminales y cajeros. Un saludo amable («Merhaba» / «Teşekkür ederim») siempre abre puertas.',
          dress: 'Capas frescas y cómodas con buen calzado para caminar.',
          items: [
            { id: 'hello_local', label: 'Saludos útiles en turco: Merhaba (Hola) y Teşekkür ederim (Gracias)' },
            { id: 'cash_try', label: 'Billetes pequeños en TRY y tarjeta Istanbulkart para ferris, tranvías y bazares' },
            { id: 'battery', label: 'Teléfono cargado para entradas digitales, BiTaksi y mapas sin conexión' },
          ],
        },
      },
    },
    de: {
      title: 'Vorbereitung & Lokale Etikette',
      subtitle: 'Lokale Hinweise für Istanbul, Kappadokien, die Ägäis und die Türkisküste',
      tipping_label: 'Trinkgeld & Türkische Lira (₺ / TRY)',
      dress_label: 'Kleidung, Moscheen & Komfort',
      checklist_label: 'Wichtige Vorbereitungsschritte',
      completed_status: 'Vorbereitet',
      not_completed: 'Bereit zum Packen',
      types: {
        gastronomy_clubbing: {
          tipping: '5–10% in Türkischer Lira (₺ / TRY) sind in Restaurants und Meyhanes üblich; in Teehäusern und Lokantas rundet man leicht auf.',
          dress: 'Gepflegtes Smart Casual. Luftiges Leinen am Tag und ein leichter Schal für die Abendbrise am Bosporus.',
          items: [
            { id: 'cash_try', label: 'Kleine Lira-Scheine (₺ / TRY) für Lokantas, Teehäuser und Trinkgeld bereithalten' },
            { id: 'confirm_res', label: 'Tische am Bosporus oder auf Dachterrassen zum Sonnenuntergang rechtzeitig bestätigen' },
            { id: 'pay_try', label: 'Am Kartenterminal stets Türkische Lira (TRY) statt Euro wählen' },
          ],
        },
        history_culture: {
          tipping: 'In Museen nicht erwartet. Für lizenzierte private Guides sind ₺300–₺800 (oder €10–€20) willkommen.',
          dress: 'In aktiven Moscheen Schultern und Knie bedecken, Schuhe ausziehen und für Damen ein leichtes Kopftuch mitführen. Griffige Schuhe für Marmor.',
          items: [
            { id: 'modest_attire', label: 'Leichtes Tuch und bequem ausziehbare Schuhe für Moscheebesuche mitnehmen' },
            { id: 'footwear', label: 'Rutschfeste Schuhe für Sultanahmet-Pflaster und den Marmor von Ephesos' },
            { id: 'water_sun', label: 'Wasser und Sonnenschutz für offene antike Ausgrabungsstätten einpacken' },
          ],
        },
        wellbeing_nature: {
          tipping: 'In historischen Hamams sind 10–15% bar für das Personal üblich; für Ballon- oder Bootscrews sind ₺300–₺700 angemessen.',
          dress: 'Hamams stellen ein Peştemal-Tuch bereit. Für den Sonnenaufgang in Kappadokien eine warme winddichte Jacke einpacken.',
          items: [
            { id: 'layer_up', label: 'Frühmorgen-Jacke für Kappadokien und offene Bosporus- oder Kekova-Boote einpacken' },
            { id: 'hammam_kit', label: 'Badekleidung und Badelatschen für historische Hamams oder Thermalquellen' },
            { id: 'offline_ok', label: 'Offline-Karten vor Ausflügen in anatolische Täler und Buchten speichern' },
          ],
        },
        general: {
          tipping: 'Immer in TRY abrechnen. Ein freundliches „Merhaba“ oder „Teşekkür ederim“ wird überall herzlich aufgenommen.',
          dress: 'Atmungsaktive Kleidung im Zwiebellook und bequeme Laufschuhe.',
          items: [
            { id: 'hello_local', label: 'Türkische Grüße griffbereit: Merhaba (Hallo) & Teşekkür ederim (Danke)' },
            { id: 'cash_try', label: 'Kleine TRY-Scheine und Istanbulkart für Fähren, Straßenbahnen und Basare' },
            { id: 'battery', label: 'Vollen Akku für digitale Museumstickets, BiTaksi und Offline-Karten bereithalten' },
          ],
        },
      },
    },
    ru: {
      title: 'Подготовка и местный этикет',
      subtitle: 'Практические советы для Стамбула, Каппадокии, Эгеиды и Бирюзового берега',
      tipping_label: 'Чаевые и турецкая лира (₺ / TRY)',
      dress_label: 'Дресс-код, мечети и комфорт',
      checklist_label: 'Важные шаги подготовки',
      completed_status: 'Готово',
      not_completed: 'К сборам',
      types: {
        gastronomy_clubbing: {
          tipping: '5–10% в турецких лирах (₺ / TRY) приняты в ресторанах и мейхане; в чайных и локантах счёт обычно слегка округляют.',
          dress: 'Элегантный городской или прибрежный smart casual; лёгкий шарф пригодится для вечернего бриза на Босфоре.',
          items: [
            { id: 'cash_try', label: 'Имейте мелкие лиры (₺ / TRY) для локант, чайных и чаевых' },
            { id: 'confirm_res', label: 'Заранее подтвердите столик у Босфора или на видовой террасе к закату' },
            { id: 'pay_try', label: 'На терминалах всегда выбирайте оплату в турецких лирах (TRY)' },
          ],
        },
        history_culture: {
          tipping: 'В музеях не требуются. Лицензированному частному гиду уместно оставить ₺300–₺800 (или €10–€20).',
          dress: 'В действующих мечетях нужны закрытые плечи и колени, снятие обуви у входа и лёгкий платок для женщин. Удобная обувь для мрамора.',
          items: [
            { id: 'modest_attire', label: 'Возьмите лёгкий платок и удобную обувь для снятия перед входом в мечети' },
            { id: 'footwear', label: 'Нескользящая обувь для брусчатки Султанахмета и мрамора Эфеса' },
            { id: 'water_sun', label: 'Вода и защита от солнца для открытых античных комплексов' },
          ],
        },
        wellbeing_nature: {
          tipping: 'В историческом хаммаме принято оставлять 10–15% наличными банщикам; экипажу гулеты или гидам в Каппадокии — ₺300–₺700.',
          dress: 'В хаммаме выдают традиционное полотенце пештемаль. Для рассвета в Каппадокии обязательно возьмите тёплую ветровку.',
          items: [
            { id: 'layer_up', label: 'Возьмите тёплую куртку для рассвета в Каппадокии и морских прогулок' },
            { id: 'hammam_kit', label: 'Купальник и шлёпанцы для исторического хаммама или термальных источников' },
            { id: 'offline_ok', label: 'Сохраните офлайн-карты перед выездом в долины Анатолии и бухты' },
          ],
        },
        general: {
          tipping: 'Всегда расплачивайтесь в лирах (TRY). Приветливое «Merhaba» и «Teşekkür ederim» всегда располагают хозяев.',
          dress: 'Дышащая многослойная одежда и удобная обувь для прогулок.',
          items: [
            { id: 'hello_local', label: 'Полезные слова: Merhaba (Здравствуйте) и Teşekkür ederim (Спасибо)' },
            { id: 'cash_try', label: 'Мелкие купюры TRY и карта Istanbulkart для паромов, трамваев и базаров' },
            { id: 'battery', label: 'Заряженный телефон для электронных билетов, BiTaksi и офлайн-карт' },
          ],
        },
      },
    },
    zh: {
      title: '行前准备与当地礼仪',
      subtitle: '适用于伊斯坦布尔、卡帕多奇亚、爱琴海与绿松石海岸的专属指南',
      tipping_label: '小费礼仪与土耳其里拉 (₺ / TRY)',
      dress_label: '着装、清真寺礼仪与舒适度',
      checklist_label: '必备行前清单',
      completed_status: '已就绪',
      not_completed: '待准备',
      types: {
        gastronomy_clubbing: {
          tipping: '餐厅与传统小酒馆（Meyhane）通常给予 5–10% 土耳其里拉（₺ / TRY）小费；茶馆与小馆（Lokanta）可适当凑整。',
          dress: '优雅休闲装；白天建议透气亚麻，博斯普鲁斯海峡傍晚微风宜备一条轻薄披肩。',
          items: [
            { id: 'cash_try', label: '随身备少量土耳其里拉（₺ / TRY）零钱用于小馆、茶馆与小费' },
            { id: 'confirm_res', label: '提前确认博斯普鲁斯海峡海景或日落露台餐位' },
            { id: 'pay_try', label: '刷卡结算时请始终选择当地货币 TRY，避免汇率加价' },
          ],
        },
        history_culture: {
          tipping: '博物馆与古迹无需小费；私人持证向导可根据服务给予 ₺300–₺800（或 €10–€20）。',
          dress: '进入清真寺需遮盖肩部与膝盖、入口脱鞋，女性需备头巾；古城大理石与石板路请穿防滑鞋。',
          items: [
            { id: 'modest_attire', label: '备好轻薄头巾与方便穿脱的鞋子以便参观清真寺' },
            { id: 'footwear', label: '穿防滑步行鞋游览苏丹阿合麦特石街与以弗所大理石大道' },
            { id: 'water_sun', label: '参观露天古迹请携带饮用水与防晒用品' },
          ],
        },
        wellbeing_nature: {
          tipping: '历史土耳其浴场（Hammam）通常给搓澡师 10–15% 现金小费；热气球团队或木帆船船员可给 ₺300–₺700。',
          dress: '浴场提供传统佩什特马尔棉布；卡帕多奇亚清晨山谷温差大，请备防风保暖外套。',
          items: [
            { id: 'layer_up', label: '前往卡帕多奇亚清晨观景或乘船出海请带防风外套' },
            { id: 'hammam_kit', label: '体验土耳其浴场或棉花堡温泉请备泳衣与防滑拖鞋' },
            { id: 'offline_ok', label: '深入安纳托利亚峡谷或海岸前提前保存离线地图' },
          ],
        },
        general: {
          tipping: '刷卡与取现始终选择土耳其里拉（TRY）。一句“Merhaba”或“Teşekkür ederim”总能收获温暖笑容。',
          dress: '舒适透气的分层穿搭与轻便步行鞋。',
          items: [
            { id: 'hello_local', label: '记住土耳其问候语：Merhaba（你好）与 Teşekkür ederim（谢谢）' },
            { id: 'cash_try', label: '备好小额 TRY 纸币与 Istanbulkart 交通卡用于渡轮、电车和集市' },
            { id: 'battery', label: '保持手机电量充足以使用电子门票、BiTaksi 与离线导航' },
          ],
        },
      },
    },
  };

  const l = countryId === 'croatia'
    ? ((croatiaContent as Record<string, typeof croatiaContent.en>)[language] || croatiaContent.en)
    : countryId === 'hungary'
      ? ((hungaryContent as Record<string, typeof hungaryContent.en>)[language] || hungaryContent.en)
      : countryId === 'turkey'
        ? ((turkeyContent as Record<string, typeof turkeyContent.en>)[language] || turkeyContent.en)
        : isNonSerbia
          ? ((nonSerbiaContent as Record<string, typeof nonSerbiaContent.en>)[language] || nonSerbiaContent.en)
          : (content[language] || content['en']);

  // Match appropriate config based on category string
  const getCategoryConfig = () => {
    if (categoryStr.includes('gastronomy') || categoryStr.includes('clubbing') || categoryStr.includes('food') || categoryStr.includes('bar')) {
      return l.types.gastronomy_clubbing;
    }
    if (categoryStr.includes('history') || categoryStr.includes('culture') || categoryStr.includes('museum')) {
      return l.types.history_culture;
    }
    if (categoryStr.includes('wellbeing') || categoryStr.includes('nature') || categoryStr.includes('medical') || categoryStr.includes('adventure') || categoryStr.includes('spa')) {
      return l.types.wellbeing_nature;
    }
    return l.types.general;
  };

  const config = getCategoryConfig();
  const items = config.items || [];
  
  // Calculate completed count
  const checkedCount = items.filter((item: any) => checkedItems[item.id]).length;
  const isFullyPrepared = checkedCount === items.length;

  return (
    <div className="bg-[#FAF9F5] border border-[#E7E4DB] rounded-[32px] p-6 space-y-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck size={16} className="text-accent-teal" />
          <h4 className="text-[13px] uppercase tracking-[0.25em] text-brand-charcoal font-black">{l.title}</h4>
        </div>
        <span className={`text-[10px] font-mono uppercase bg-emerald-500/10 text-emerald-700 font-bold px-3 py-1 rounded-full ${
          isFullyPrepared ? 'opacity-100 scale-100' : 'opacity-60'
        } transition-all duration-300`}>
          {isFullyPrepared ? `✓ ${l.completed_status}` : `${checkedCount}/${items.length} ${l.not_completed}`}
        </span>
      </div>

      <p className="text-base text-[#5C5A4D] leading-relaxed font-sans italic font-medium">
        {l.subtitle}
      </p>

      {/* Info grids */}
      <div className="grid grid-cols-1 gap-3 pt-1">
        {/* Tipping advice */}
        <div className="bg-white border border-[#E7E4DB] p-5 rounded-2xl flex items-start gap-4 shadow-xs">
          <div className="w-10 h-10 rounded-xl bg-accent-teal/10 flex items-center justify-center shrink-0">
            <DollarSign size={16} className="text-accent-teal" />
          </div>
          <div className="space-y-1">
            <p className="text-[11.5px] uppercase tracking-widest text-[#155e5b] font-black">{l.tipping_label}</p>
            <p className="text-base leading-relaxed text-brand-charcoal font-semibold">{config.tipping}</p>
          </div>
        </div>

        {/* Dress code advice */}
        <div className="bg-white border border-[#E7E4DB] p-5 rounded-2xl flex items-start gap-4 shadow-xs">
          <div className="w-10 h-10 rounded-xl bg-accent-red/10 flex items-center justify-center shrink-0">
            <Shirt size={15} className="text-accent-red" />
          </div>
          <div className="space-y-1">
            <p className="text-[11.5px] uppercase tracking-widest text-[#8A1F1F] font-black">{l.dress_label}</p>
            <p className="text-base leading-relaxed text-brand-charcoal font-semibold">{config.dress}</p>
          </div>
        </div>
      </div>

      {/* Interactive packing check list */}
      <div className="pt-4 border-t border-[#F0EDE6] space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles size={13} className="text-[#8C8A7D]" />
          <p className="text-[11px] uppercase tracking-widest text-[#6C6A5D] font-extrabold">{l.checklist_label}</p>
        </div>

        <div className="space-y-2.5">
          {items.map((item: any) => {
            const isChecked = !!checkedItems[item.id];
            return (
              <button
                key={item.id}
                onClick={() => toggleItem(item.id)}
                className={`w-full p-4.5 rounded-xl border text-left flex items-start gap-3.5 cursor-pointer transition-all outline-none active:scale-[0.99] group min-h-[52px] ${
                  isChecked 
                    ? 'bg-emerald-500/5 border-emerald-500/20 text-brand-charcoal/40 line-through decoration-brand-charcoal/20' 
                    : 'bg-white border-[#E7E4DB] hover:border-[#D5D3C8] text-brand-charcoal hover:shadow-xs'
                }`}
              >
                <div className="shrink-0 mt-0.5 transition-transform group-hover:scale-105 duration-200">
                  {isChecked ? (
                    <CheckSquare size={16} className="text-emerald-600" />
                  ) : (
                    <Square size={16} className="text-[#D5D3C8] group-hover:text-[#8C8A7D]" />
                  )}
                </div>
                <span className="text-base leading-snug font-bold">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
