import type { LocalCourier } from "./catalogue";
import type { Zone } from "./zones";

// Couriers working inside each country, for the last leg from the receiving hub to the
// shopper. Researched November 2026 (see docs/DELIVERY.md); the markets with the most
// shoppers have their own entries, with fees, in catalogue.ts. Every country also gets its
// national post.

type Entry = readonly [name: string, website?: string, handover?: "pickup", note?: string];

/** National postal operators beyond the ones catalogue.ts names (territories use their administering post). */
export const MORE_POSTS: Readonly<Record<string, string>> = {
  AF: "Afghan Post", AM: "HayPost", AZ: "Azerpost", GE: "Georgian Post", KG: "Kyrgyz Post", TJ: "Tajik Post", TM: "Turkmenpost", MN: "Mongol Post",
  BT: "Bhutan Post", MV: "Maldives Post", BN: "Brunei Postal Services", LA: "Lao Post", MM: "Myanma Post", TL: "Correios de Timor-Leste", CN: "China Post",
  PG: "Post PNG", WS: "Samoa Post", TO: "Tonga Post", VU: "Vanuatu Post", SB: "Solomon Post", NC: "OPT-NC", PF: "Fare Rata", CK: "Cook Islands Post",
  KI: "Kiribati Post", TV: "Tuvalu Post", NR: "Nauru Post", NU: "Niue Post", NF: "Norfolk Island Post", PW: "Palau Post", MH: "Marshall Islands Postal Service",
  FM: "FSM Postal Service", AS: "USPS", GU: "USPS", MP: "USPS", UM: "USPS", PR: "USPS", VI: "USPS", CX: "Australia Post", CC: "Australia Post",
  AX: "Åland Post", AL: "Posta Shqiptare", AD: "Andorran Post", BY: "Belpochta", BA: "BH Pošta", FO: "Posta", GI: "Royal Gibraltar Post Office",
  GG: "Guernsey Post", JE: "Jersey Post", IM: "Isle of Man Post Office", XK: "Posta e Kosovës", LI: "Liechtensteinische Post", MD: "Poșta Moldovei",
  MC: "La Poste Monaco", ME: "Pošta Crne Gore", MK: "Pošta na Severna Makedonija", SM: "Poste San Marino", SJ: "Posten Bring", VA: "Poste Vaticane",
  AO: "Correios de Angola", BJ: "La Poste du Bénin", BF: "SONAPOST", BI: "Régie Nationale des Postes", CV: "Correios de Cabo Verde", CG: "SOPECO",
  CD: "SCPT", DJ: "La Poste de Djibouti", SZ: "Eswatini Post", GA: "La Poste du Gabon", GM: "GAMPOST", GN: "La Poste Guinéenne", LS: "Lesotho Post",
  LY: "Libya Post", MG: "Paositra Malagasy", MW: "Malawi Posts", ML: "La Poste du Mali", MR: "Mauripost", MZ: "Correios de Moçambique", NE: "Niger Poste",
  SC: "Seychelles Post", SL: "SALPOST", SO: "Somali Post", SD: "Sudapost", TG: "La Poste du Togo", YT: "La Poste", RE: "La Poste", SH: "St Helena Post",
  AI: "Anguilla Postal Service", AW: "Post Aruba", BS: "Bahamas Postal Service", BB: "Barbados Postal Service", BZ: "Belize Postal Service",
  BM: "Bermuda Post Office", BO: "Agencia Boliviana de Correos", VG: "BVI Post", KY: "Cayman Islands Postal Service", CR: "Correos de Costa Rica",
  CU: "Correos de Cuba", CW: "CPost", DM: "Dominica Post", DO: "INPOSDOM", SV: "Correos de El Salvador", FK: "Falkland Islands Post", GF: "La Poste",
  GL: "Tusass", GD: "Grenada Postal Corporation", GP: "La Poste", GT: "El Correo de Guatemala", GY: "Guyana Post Office", HT: "Office des Postes d'Haïti",
  HN: "Honducor", JM: "Jamaica Post", MQ: "La Poste", NI: "Correos de Nicaragua", PA: "Correos de Panamá", PY: "Correo Paraguayo", SX: "Postal Services St. Maarten",
  BL: "La Poste", MF: "La Poste", PM: "La Poste", LC: "Saint Lucia Postal Service", VC: "SVG Postal Corporation", SR: "Surpost", TT: "TTPost", VE: "Ipostel",
  IR: "Iran Post", IQ: "Iraqi Post", PS: "Palestine Post", SY: "Syrian Post", YE: "Yemen Post",
};

/** Private couriers and pickup networks, country by country. */
export const LOCAL_COURIERS: Readonly<Record<string, readonly Entry[]>> = {
  // Europe
  AT: [["Österreichische Post", "https://www.post.at"], ["DPD Austria", "https://www.dpd.com/at"], ["GLS Austria", "https://gls-group.com/AT"]],
  BE: [["bpost", "https://www.bpost.be"], ["DPD Belgium", "https://www.dpd.com/be"], ["GLS Belgium", "https://gls-group.com/BE"], ["PostNL", "https://www.postnl.be"]],
  NL: [["PostNL", "https://www.postnl.nl"], ["DHL eCommerce", "https://www.dhlparcel.nl"], ["DPD", "https://www.dpd.com/nl"], ["GLS", "https://gls-group.com/NL"]],
  LU: [["POST Luxembourg", "https://www.post.lu"], ["DPD Luxembourg", "https://www.dpd.com/lu"]],
  IT: [["Poste Italiane", "https://www.poste.it"], ["BRT", "https://www.brt.it"], ["GLS Italy", "https://www.gls-italy.com"], ["SDA", "https://www.sda.it"], ["InPost lockers", "https://inpost.it", "pickup"]],
  ES: [["Correos", "https://www.correos.es"], ["SEUR", "https://www.seur.com"], ["MRW", "https://www.mrw.es"], ["GLS Spain", "https://gls-group.com/ES"], ["Correos Express", "https://www.correosexpress.com"]],
  PT: [["CTT", "https://www.ctt.pt"], ["DPD Portugal", "https://www.dpd.com/pt"], ["GLS Portugal", "https://gls-group.com/PT"], ["MRW", "https://www.mrw.pt"]],
  IE: [["An Post", "https://www.anpost.com"], ["DPD Ireland", "https://www.dpd.ie"], ["Fastway Couriers", "https://www.fastway.ie"]],
  CH: [["Swiss Post", "https://www.post.ch"], ["DPD Switzerland", "https://www.dpd.com/ch"], ["Planzer", "https://www.planzer.ch"]],
  PL: [["InPost lockers", "https://inpost.pl", "pickup", "Collect from a Paczkomat, any time"], ["Poczta Polska", "https://www.poczta-polska.pl"], ["DPD Polska", "https://www.dpd.com/pl"], ["DHL Parcel Polska", "https://www.dhl.com/pl"], ["ORLEN Paczka", "https://www.orlenpaczka.pl", "pickup"]],
  CZ: [["Zásilkovna (Packeta)", "https://www.zasilkovna.cz", "pickup"], ["Česká pošta", "https://www.ceskaposta.cz"], ["PPL", "https://www.ppl.cz"], ["DPD", "https://www.dpd.com/cz"], ["GLS", "https://gls-group.com/CZ"]],
  SK: [["Packeta", "https://www.packeta.sk", "pickup"], ["Slovenská pošta", "https://www.posta.sk"], ["DPD", "https://www.dpd.com/sk"], ["GLS", "https://gls-group.com/SK"]],
  HU: [["Magyar Posta", "https://www.posta.hu"], ["GLS Hungary", "https://gls-group.com/HU"], ["Foxpost lockers", "https://foxpost.hu", "pickup"], ["Packeta", "https://www.packeta.hu", "pickup"], ["DPD", "https://www.dpd.com/hu"]],
  RO: [["Sameday", "https://sameday.ro", undefined, "Door or an easybox locker; Cargus is now part of it"], ["Fan Courier", "https://www.fancourier.ro"], ["Poșta Română", "https://www.posta-romana.ro"], ["DPD Romania", "https://www.dpd.com/ro"], ["GLS Romania", "https://gls-group.com/RO"]],
  BG: [["Econt", "https://www.econt.com"], ["Speedy", "https://www.speedy.bg"], ["Sameday", "https://sameday.bg"], ["BOX NOW lockers", "https://boxnow.bg", "pickup"]],
  GR: [["ACS Courier", "https://www.acscourier.net"], ["Geniki Taxydromiki", "https://www.taxydromiki.com"], ["Speedex", "https://www.speedex.gr"], ["ELTA Courier", "https://www.elta-courier.gr"], ["BOX NOW lockers", "https://boxnow.gr", "pickup"]],
  HR: [["Hrvatska pošta", "https://www.posta.hr"], ["GLS Croatia", "https://gls-group.com/HR"], ["DPD Croatia", "https://www.dpd.com/hr"], ["Overseas Express", "https://www.overseas.hr"], ["BOX NOW lockers", "https://boxnow.hr", "pickup"]],
  SI: [["Pošta Slovenije", "https://www.posta.si"], ["GLS Slovenia", "https://gls-group.com/SI"], ["DPD Slovenia", "https://www.dpd.com/si"]],
  RS: [["Pošta Srbije", "https://www.posta.rs"], ["Post Express", "https://www.postexpress.rs"], ["AKS", "https://www.aks.rs"], ["BEX Express", "https://www.bex.rs"], ["D Express", "https://www.dexpress.rs"]],
  BA: [["BH Pošta", "https://www.posta.ba"], ["Euroexpress", "https://www.euroexpress.ba"], ["X Express", "https://www.xexpress.ba"]],
  UA: [["Nova Poshta", "https://novaposhta.ua", undefined, "Door, a branch or a parcel locker"], ["Ukrposhta", "https://www.ukrposhta.ua"], ["Meest", "https://meest.com"]],
  MD: [["Poșta Moldovei", "https://www.posta.md"], ["Nova Post Moldova", "https://novapost.com/en-md"]],
  BY: [["Belpochta", "https://www.belpost.by"], ["Evropochta", "https://evropochta.by", "pickup"]],
  RU: [["Russian Post", "https://www.pochta.ru"], ["CDEK", "https://www.cdek.ru"], ["Boxberry", "https://boxberry.ru", "pickup"]],
  SE: [["PostNord", "https://www.postnord.se"], ["DHL Sweden", "https://www.dhl.com/se"], ["Instabox", "https://instabox.io", "pickup"], ["Bring", "https://www.bring.se"]],
  DK: [["PostNord", "https://www.postnord.dk"], ["GLS Denmark", "https://gls-group.com/DK"], ["DAO", "https://www.dao.as"], ["Bring", "https://www.bring.dk"]],
  NO: [["Posten Bring", "https://www.posten.no"], ["Helthjem", "https://helthjem.no"], ["PostNord", "https://www.postnord.no"], ["Instabox", "https://instabox.io", "pickup"]],
  FI: [["Posti", "https://www.posti.fi"], ["Matkahuolto", "https://www.matkahuolto.fi", "pickup"], ["DB Schenker", "https://www.dbschenker.com/fi-fi"], ["Budbee", "https://budbee.com"]],
  EE: [["Omniva", "https://www.omniva.ee", "pickup"], ["DPD Estonia", "https://www.dpd.com/ee"], ["SmartPOST lockers", "https://itella.ee", "pickup"], ["Venipak", "https://www.venipak.ee"]],
  LV: [["Latvijas Pasts", "https://www.pasts.lv"], ["Omniva", "https://www.omniva.lv", "pickup"], ["DPD Latvia", "https://www.dpd.com/lv"], ["Venipak", "https://www.venipak.lv"]],
  LT: [["Lietuvos paštas", "https://www.post.lt"], ["Omniva", "https://www.omniva.lt", "pickup"], ["DPD Lithuania", "https://www.dpd.com/lt"], ["Venipak", "https://www.venipak.lt"]],
  IS: [["Pósturinn", "https://posturinn.is"], ["Dropp", "https://www.dropp.is", "pickup"]],
  MT: [["MaltaPost", "https://www.maltapost.com"]],
  CY: [["Cyprus Post", "https://www.cypruspost.post"], ["ACS Courier Cyprus", "https://www.acscourier.com.cy"], ["Akis Express", "https://www.akisexpress.com"], ["BOX NOW lockers", "https://boxnow.cy", "pickup"]],
  AL: [["Posta Shqiptare", "https://www.postashqiptare.al"]],
  MK: [["Pošta na Severna Makedonija", "https://www.posta.com.mk"]],
  ME: [["Pošta Crne Gore", "https://www.postacg.me"]],
  // Middle East
  TR: [["Yurtiçi Kargo", "https://www.yurticikargo.com"], ["Aras Kargo", "https://www.araskargo.com.tr"], ["MNG Kargo", "https://www.mngkargo.com.tr"], ["PTT Kargo", "https://www.ptt.gov.tr"], ["Sürat Kargo", "https://www.suratkargo.com.tr"], ["HepsiJET", "https://www.hepsijet.com"], ["Trendyol Express", "https://www.trendyolexpress.com"]],
  SA: [["SMSA Express", "https://www.smsaexpress.com"], ["Aramex", "https://www.aramex.com"], ["Naqel Express", "https://www.naqelexpress.com"], ["SPL (Saudi Post)", "https://splonline.com.sa"], ["J&T Express Saudi", "https://www.jtexpress.sa"]],
  QA: [["Qatar Post", "https://www.qatarpost.qa"], ["Aramex", "https://www.aramex.com"]],
  KW: [["Aramex", "https://www.aramex.com"], ["Kuwait Post", "https://www.moc.gov.kw"]],
  BH: [["Bahrain Post", "https://www.bahrainpost.gov.bh"], ["Aramex", "https://www.aramex.com"]],
  OM: [["Oman Post", "https://www.omanpost.om"], ["Aramex", "https://www.aramex.com"]],
  JO: [["Aramex", "https://www.aramex.com"], ["Jordan Post", "https://www.jordanpost.com.jo"]],
  LB: [["Aramex", "https://www.aramex.com"], ["LibanPost", "https://www.libanpost.com"]],
  IL: [["Israel Post", "https://www.israelpost.co.il"], ["HFD", "https://www.hfd.co.il"], ["Cheetah Express", "https://www.cheetah.co.il"]],
  IQ: [["Aramex", "https://www.aramex.com"]],
  // Asia-Pacific
  CN: [["SF Express", "https://www.sf-express.com"], ["JD Logistics", "https://www.jdl.com"], ["ZTO Express", "https://www.zto.com"], ["YTO Express", "https://www.yto.net.cn"]],
  JP: [["Japan Post", "https://www.post.japanpost.jp"], ["Yamato Transport", "https://www.kuronekoyamato.co.jp"], ["Sagawa Express", "https://www.sagawa-exp.co.jp"]],
  KR: [["CJ Logistics", "https://www.cjlogistics.com"], ["Korea Post", "https://www.epost.go.kr"], ["Hanjin", "https://www.hanjin.com"], ["Lotte Global Logistics", "https://www.lotteglogis.com"], ["Logen", "https://www.ilogen.com"]],
  TW: [["Chunghwa Post", "https://www.post.gov.tw"], ["T-Cat", "https://www.t-cat.com.tw"], ["HCT Logistics", "https://www.hct.com.tw"]],
  HK: [["SF Express", "https://www.sf-express.com"], ["Hongkong Post", "https://www.hongkongpost.hk"], ["Lalamove", "https://www.lalamove.com", undefined, "On-demand, same day"]],
  MO: [["SF Express", "https://www.sf-express.com"], ["Macau Post", "https://www.macaupost.gov.mo"]],
  SG: [["SingPost", "https://www.singpost.com"], ["Ninja Van", "https://www.ninjavan.co/en-sg"], ["J&T Express Singapore", "https://www.jtexpress.sg"], ["Qxpress", "https://www.qxpress.net"]],
  MY: [["J&T Express Malaysia", "https://www.jtexpress.my"], ["Pos Malaysia", "https://www.pos.com.my"], ["Ninja Van", "https://www.ninjavan.co/en-my"], ["City-Link Express", "https://www.citylinkexpress.com"], ["GDex", "https://gdexpress.com"], ["SPX Express", "https://spx.com.my"]],
  TH: [["Kerry Express (KEX)", "https://th.kex-express.com"], ["Flash Express", "https://www.flashexpress.co.th"], ["J&T Express Thailand", "https://www.jtexpress.co.th"], ["Thailand Post", "https://www.thailandpost.co.th"], ["Ninja Van", "https://www.ninjavan.co/th-th"]],
  VN: [["Giao Hàng Nhanh (GHN)", "https://ghn.vn"], ["Giao Hàng Tiết Kiệm (GHTK)", "https://giaohangtietkiem.vn"], ["Viettel Post", "https://viettelpost.com.vn"], ["Vietnam Post", "https://www.vnpost.vn"], ["J&T Express Vietnam", "https://jtexpress.vn"], ["SPX Express", "https://spx.vn"]],
  KH: [["J&T Express Cambodia", "https://www.jtexpress.com.kh"], ["Cambodia Post", "https://www.cambodiapost.post"]],
  PK: [["TCS", "https://www.tcsexpress.com"], ["Leopards Courier", "https://www.leopardscourier.com"], ["PostEx", "https://postex.pk"], ["M&P", "https://www.mulphilog.com"], ["Trax", "https://trax.pk"], ["Pakistan Post", "https://www.pakpost.gov.pk"]],
  BD: [["Pathao Courier", "https://pathao.com"], ["Steadfast Courier", "https://steadfast.com.bd"], ["RedX", "https://redx.com.bd"], ["Paperfly", "https://paperfly.com.bd"], ["Sundarban Courier", "https://www.sundarbancourierltd.com"]],
  LK: [["Prompt Xpress", "https://promptxpress.lk"], ["Sri Lanka Post", "https://www.slpost.gov.lk"]],
  NP: [["Nepal Post", "https://www.nepalpost.gov.np"], ["Pathao Nepal", "https://pathao.com/np"]],
  NZ: [["NZ Post", "https://www.nzpost.co.nz"], ["CourierPost", "https://www.courierpost.co.nz"], ["NZ Couriers", "https://www.nzcouriers.co.nz"], ["Aramex New Zealand", "https://www.aramex.co.nz"]],
  KZ: [["Kazpost", "https://post.kz"], ["CDEK", "https://www.cdek.kz"]],
  UZ: [["Uzbekiston Pochtasi", "https://www.pochta.uz"], ["CDEK", "https://www.cdek.uz"]],
  GE: [["Georgian Post", "https://www.gpost.ge"]],
  AM: [["HayPost", "https://www.haypost.am"]],
  // Africa
  MA: [["Amana (Barid Al-Maghrib)", "https://www.amana.ma"], ["Aramex", "https://www.aramex.com"], ["CTM Messagerie", "https://www.ctm.ma", "pickup"], ["Speedaf Morocco", "https://www.speedaf.com"]],
  DZ: [["Yalidine", "https://yalidine.com", undefined, "58 wilayas, door or stop-desk"], ["ZR Express", "https://zrexpress.com"], ["Maystro Delivery", "https://maystro-delivery.com"], ["Algérie Poste", "https://www.poste.dz"]],
  TN: [["Rapid-Poste (La Poste Tunisienne)", "https://www.poste.tn"], ["Aramex", "https://www.aramex.com"]],
  SN: [["PAPS", "https://www.paps.sn"], ["La Poste du Sénégal", "https://www.laposte.sn"]],
  CM: [["Campost", "https://www.campost.cm"]],
  BJ: [["Gozem", "https://www.gozem.co"], ["La Poste du Bénin", "https://www.laposte.bj"]],
  TG: [["Gozem", "https://www.gozem.co"], ["La Poste du Togo", "https://www.laposte.tg"]],
  UG: [["Posta Uganda", "https://www.ugapost.co.ug"], ["Speedaf Uganda", "https://www.speedaf.com"], ["SafeBoda", "https://safeboda.com", undefined, "Kampala, same day"]],
  TZ: [["Tanzania Posts Corporation", "https://www.posta.co.tz"]],
  RW: [["Iposita", "https://www.iposita.rw"]],
  ET: [["Ethiopian Postal Service", "https://www.ethiopostal.com"]],
  ZM: [["Zampost", "https://www.zampost.com.zm"]],
  ZW: [["Zimpost", "https://www.zimpost.co.zw"]],
  NA: [["NamPost", "https://www.nampost.com.na"]],
  BW: [["BotswanaPost", "https://www.botspost.co.bw"]],
  MU: [["Mauritius Post", "https://www.mauritiuspost.mu"]],
  // Americas
  AR: [["Andreani", "https://www.andreani.com"], ["OCA", "https://www.oca.com.ar", undefined, "Door or an OCA locker"], ["Correo Argentino", "https://www.correoargentino.com.ar"]],
  CL: [["Chilexpress", "https://www.chilexpress.cl"], ["Starken", "https://www.starken.cl"], ["Blue Express", "https://www.blue.cl"], ["Correos de Chile", "https://www.correos.cl"]],
  CO: [["Servientrega", "https://www.servientrega.com"], ["Coordinadora", "https://www.coordinadora.com"], ["Interrapidísimo", "https://www.interrapidisimo.com"], ["4-72", "https://www.4-72.com.co"]],
  PE: [["Olva Courier", "https://www.olvacourier.com"], ["Shalom", "https://www.shalom.com.pe", "pickup"], ["Serpost", "https://www.serpost.com.pe"]],
  EC: [["Servientrega Ecuador", "https://www.servientrega.com.ec"], ["Tramaco Express", "https://www.tramaco.com.ec"]],
  UY: [["DAC", "https://www.dac.com.uy"], ["UES", "https://www.ues.com.uy"], ["Correo Uruguayo", "https://www.correo.com.uy"]],
  VE: [["MRW Venezuela", "https://www.mrw.com.ve"], ["Zoom", "https://zoom.red"], ["Tealca", "https://www.tealca.com"]],
  GT: [["Cargo Expreso", "https://www.cargoexpreso.com"], ["Guatex", "https://www.guatex.com"]],
  DO: [["INPOSDOM", "https://www.inposdom.gob.do"]],
  JM: [["Jamaica Post", "https://www.jamaicapost.gov.jm"]],
  TT: [["TTPost", "https://www.ttpost.net"]],
};

/** What one local delivery usually costs, by zone, in cents. */
const ZONE_FEE: Record<Zone, number> = { asia: 300, "south-asia-oceania": 200, "middle-east": 400, europe: 550, "north-america": 900, "latin-america": 400, africa: 250 };
/** Places where local delivery costs more than the rest of their zone. */
const DEAR = new Set(["JP", "KR", "TW", "HK", "SG", "AU", "NZ", "CH", "NO", "IS", "DK", "SE", "FI", "IL", "QA", "KW", "AE"]);

export function localFee(country: string, zone: Zone) {
  return DEAR.has(country) ? Math.max(ZONE_FEE[zone], 700) : ZONE_FEE[zone];
}

const slug = (name: string) => name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The researched couriers for a country, priced by its zone. */
export function researchedCouriers(country: string, zone: Zone): LocalCourier[] {
  return (LOCAL_COURIERS[country] ?? []).map(([name, website = "", handover = undefined, note = undefined]) => ({
    id: slug(name),
    name,
    website,
    handover: handover ?? "door",
    fee: handover === "pickup" ? Math.round(localFee(country, zone) * 0.7) : localFee(country, zone),
    days: [1, 4],
    ...(note && { note }),
  }));
}
