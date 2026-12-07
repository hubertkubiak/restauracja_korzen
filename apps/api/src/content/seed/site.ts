import type {
  Banner,
  BusinessInfo,
  OpeningHoursDto,
  OrderingSettings,
  Page,
  ReservationSettings,
  VoucherSettings,
} from '@korzen/contracts';

export const BUSINESS: BusinessInfo = {
  name: 'Korzeń — kuchnia roślinna',
  tagline: {
    pl: 'Jedzenie, które smakuje. Przy okazji roślinne.',
    en: 'Food that tastes great. Plant-based, by the way.',
  },
  address: { street: 'ul. Przykładowa 12', postcode: '02-512', city: 'Warszawa' },
  phone: '+48 22 100 20 30',
  email: 'kontakt@korzen.example',
  nip: '1234563218',
  socials: [
    { name: 'Instagram', url: 'https://example.com/korzen/instagram' },
    { name: 'Facebook', url: 'https://example.com/korzen/facebook' },
  ],
  geo: { lat: 52.1985, lng: 21.0263 },
  priceRange: '$$',
  seats: 40,
};

/** Holiday exceptions are generated for the current and next year so the demo never goes stale. */
export function openingHours(now: Date): OpeningHoursDto {
  const y = now.getUTCFullYear();
  const exceptions = [y, y + 1].flatMap((year) => [
    {
      date: `${year}-12-24`,
      closed: true,
      note: { pl: 'Wigilia — zamknięte', en: 'Christmas Eve — closed' },
    },
    {
      date: `${year}-12-25`,
      closed: true,
      note: { pl: 'Boże Narodzenie — zamknięte', en: 'Christmas — closed' },
    },
    {
      date: `${year}-12-26`,
      closed: true,
      note: { pl: 'Drugi dzień świąt — zamknięte', en: 'Boxing Day — closed' },
    },
    {
      date: `${year}-12-31`,
      closed: false,
      open: '12:00',
      close: '18:00',
      note: { pl: 'Sylwester — krócej', en: "New Year's Eve — shorter hours" },
    },
    {
      date: `${year + 1}-01-01`,
      closed: true,
      note: { pl: 'Nowy Rok — zamknięte', en: "New Year's Day — closed" },
    },
  ]);
  return {
    weekly: [
      { day: 1, open: '12:00', close: '22:00' },
      { day: 2, open: '12:00', close: '22:00' },
      { day: 3, open: '12:00', close: '22:00' },
      { day: 4, open: '12:00', close: '22:00' },
      { day: 5, open: '12:00', close: '23:00' },
      { day: 6, open: '12:00', close: '23:00' },
      { day: 7, open: '10:00', close: '21:00' },
    ],
    exceptions: exceptions.filter((e, i, all) => all.findIndex((x) => x.date === e.date) === i),
  };
}

export function holidayBanner(now: Date): Banner {
  const y = now.getUTCFullYear();
  return {
    text: {
      pl: '24–26.12 zamknięte. 31.12 do 18:00. Wesołych Świąt!',
      en: 'Closed 24–26 Dec. 31 Dec until 6 pm. Happy holidays!',
    },
    variant: 'info',
    activeFrom: `${y}-12-01T00:00:00.000Z`,
    activeTo: `${y}-12-27T00:00:00.000Z`,
  };
}

export const ORDERING: OrderingSettings = {
  asapPickupMin: 30,
  asapDeliveryMin: 50,
  maxOrdersPerSlot: 6,
  packaging: { perItem: 200, max: 1000 },
  tipPresets: [0, 5, 10, 15],
  deliveryZones: [
    {
      id: 'A',
      name: 'Strefa A',
      prefixes: ['02-5', '02-6', '00-7'],
      minOrder: 5000,
      fee: 700,
      freeFrom: 12000,
    },
    {
      id: 'B',
      name: 'Strefa B',
      prefixes: ['02-0', '02-7', '00-5', '00-6', '02-9'],
      minOrder: 8000,
      fee: 1200,
      freeFrom: 18000,
    },
  ],
};

export const RESERVATIONS: ReservationSettings = {
  slotCapacity: 16,
  windowCapacity: 40,
  windowMinutes: 120,
  maxPartySize: 8,
  daysAhead: 30,
  blockedRanges: [],
};

export const VOUCHERS: VoucherSettings = {
  presetAmounts: [10000, 15000, 20000, 30000],
  customMin: 5000,
  customMax: 100000,
  validityMonths: 12,
  templates: [
    {
      id: 'uniwersalny',
      name: { pl: 'Uniwersalny', en: 'Classic' },
      colors: { background: '#1F3B2D', foreground: '#F6F1E7', accent: '#C4623A' },
    },
    {
      id: 'urodziny',
      name: { pl: 'Urodziny', en: 'Birthday' },
      colors: { background: '#9C4824', foreground: '#FFFFFF', accent: '#F6F1E7' },
    },
    {
      id: 'swieta',
      name: { pl: 'Święta', en: 'Holidays' },
      colors: { background: '#F6F1E7', foreground: '#1F3B2D', accent: '#9E2A2B' },
    },
  ],
};

export const SUPPLIERS = [
  {
    name: 'Ekofarma Zielony Zagon',
    place: 'Garwolin',
    what: { pl: 'warzywa sezonowe i zioła', en: 'seasonal vegetables and herbs' },
  },
  {
    name: 'Sad Pod Lipą',
    place: 'Grójec',
    what: { pl: 'jabłka, gruszki, pigwa', en: 'apples, pears, quince' },
  },
  {
    name: 'Grzybiarnia Leśny Kąt',
    place: 'Otwock',
    what: { pl: 'boczniaki i shiitake', en: 'oyster and shiitake mushrooms' },
  },
  {
    name: 'Młyn Wodny Bugaj',
    place: 'Siedlce',
    what: { pl: 'mąka żytnia na zakwas', en: 'rye flour for our sourdough' },
  },
  {
    name: 'Winnica Dwa Brzegi',
    place: 'Kazimierz Dolny',
    what: { pl: 'wina naturalne', en: 'natural wines' },
  },
  {
    name: 'Tofurnia Soja i Spółka',
    place: 'Warszawa',
    what: { pl: 'tofu i tempeh', en: 'tofu and tempeh' },
  },
];

const DEMO_NOTE = {
  pl: 'Dokument przykładowy w aplikacji demonstracyjnej. Restauracja Korzeń jest fikcyjna.',
  en: 'Sample document in a demo application. Korzeń is a fictional restaurant.',
};

const seo = (pl: string, en: string, dpl: string, den: string) => ({
  metaTitle: { pl, en },
  metaDescription: { pl: dpl, en: den },
  ogImage: null,
});

const text = (hpl: string, hen: string, pl: string, en: string) => ({
  type: 'text' as const,
  heading: { pl: hpl, en: hen },
  body: { pl, en },
});

export const PAGES: Page[] = [
  {
    slug: 'o-nas',
    title: { pl: 'O nas', en: 'About us' },
    seo: seo(
      'O nas',
      'About us',
      'Korzeń to sezonowa kuchnia roślinna na Mokotowie: fermentacje, zakwas z własnej piekarni i naturalne wina.',
      'Korzeń is a seasonal plant-based kitchen in Mokotów: ferments, house sourdough and natural wines.',
    ),
    blocks: [
      text(
        'Jedzenie, które smakuje',
        'Food that tastes great',
        'Korzeń zaczął się od piekarni w piwnicy i słoików z kiszonkami na każdym parapecie. Dziś to 40 miejsc na Mokotowie, kuchnia, która zmienia kartę razem z porami roku, i zespół, który wierzy, że roślinne jedzenie nie musi niczego udowadniać — ma po prostu smakować.\n\nPieczemy chleb na zakwasie codziennie rano, fermentujemy warzywa przez cały rok, a kombuchę robimy w piwnicy obok. Wina wybieramy od małych winiarzy, którzy pracują bez chemii.',
        'Korzeń started as a basement bakery and jars of ferments on every windowsill. Today it is 40 seats in Mokotów, a kitchen that changes its menu with the seasons and a team that believes plant-based food has nothing to prove — it just has to taste good.\n\nWe bake sourdough every morning, ferment vegetables all year round and brew kombucha in the cellar next door. Our wines come from small growers who work without chemistry.',
      ),
      text(
        'Dostępność',
        'Accessibility',
        'Wejście do restauracji jest bez progu, a toaleta jest dostosowana do potrzeb osób z niepełnosprawnościami. Menu jest dostępne w wersji HTML, czytelnej dla czytników ekranu.',
        'The entrance is step-free and we have an accessible toilet. The menu is published as HTML, readable by screen readers.',
      ),
      { type: 'suppliers', items: SUPPLIERS },
      {
        type: 'cta',
        label: { pl: 'Zarezerwuj stolik', en: 'Book a table' },
        href: '/rezerwacja',
        text: {
          pl: 'Wpadnij na kolację — mamy 40 miejsc.',
          en: 'Come for dinner — we have 40 seats.',
        },
      },
    ],
  },
  {
    slug: 'regulamin',
    title: { pl: 'Regulamin', en: 'Terms of service' },
    seo: seo(
      'Regulamin',
      'Terms of service',
      'Regulamin zamówień online, voucherów i rezerwacji.',
      'Terms for online orders, vouchers and bookings.',
    ),
    blocks: [
      text('Uwaga', 'Note', DEMO_NOTE.pl, DEMO_NOTE.en),
      text(
        '1. Zamówienia online',
        '1. Online orders',
        'Zamówienia z odbiorem osobistym i dowozem przyjmujemy codziennie od otwarcia do godziny przed zamknięciem. Zamówienie jest złożone po opłaceniu. Restauracja potwierdza przyjęcie zamówienia i podaje szacowany czas realizacji. Dowóz realizujemy w strefach określonych kodami pocztowymi; minimalna wartość zamówienia i opłata za dowóz zależą od strefy.',
        'We accept pickup and delivery orders daily from opening until one hour before closing. An order is placed once paid. The restaurant confirms the order and gives an estimated time. Delivery is available in zones defined by postcodes; the minimum order value and delivery fee depend on the zone.',
      ),
      text(
        '2. Płatności i zwroty',
        '2. Payments and refunds',
        'Płatności obsługuje operator płatności (BLIK, Przelewy24, karta). W przypadku odrzucenia lub anulowania opłaconego zamówienia przez restaurację zwracamy całą kwotę tą samą metodą płatności, a część opłaconą voucherem przywracamy na saldo vouchera.',
        'Payments are processed by a payment provider (BLIK, Przelewy24, card). If the restaurant rejects or cancels a paid order, we refund the full amount using the same payment method; any part paid with a voucher is restored to the voucher balance.',
      ),
      text(
        '3. Vouchery',
        '3. Gift vouchers',
        'Voucher jest ważny 12 miesięcy od zakupu. Można go wykorzystać na wszystkie pozycje, także napoje i napiwek, wielokrotnie, do wyczerpania salda — online i na miejscu. Voucher nie podlega wymianie na gotówkę.',
        'A voucher is valid for 12 months from purchase. It can be used for everything, including drinks and tips, multiple times until the balance is used up — online and on site. Vouchers cannot be exchanged for cash.',
      ),
      text(
        '4. Napiwki',
        '4. Tips',
        'Napiwek jest dobrowolny i domyślnie wynosi 0%. 100% napiwku trafia do zespołu kuchni i sali.',
        'Tips are voluntary and default to 0%. 100% of tips go to the kitchen and floor team.',
      ),
      text(
        '5. Reklamacje',
        '5. Complaints',
        'Reklamacje można składać e-mailem na adres kontakt@korzen.example w ciągu 14 dni. Odpowiadamy w ciągu 14 dni.',
        'Complaints can be sent to kontakt@korzen.example within 14 days. We reply within 14 days.',
      ),
    ],
  },
  {
    slug: 'polityka-prywatnosci',
    title: { pl: 'Polityka prywatności', en: 'Privacy policy' },
    seo: seo(
      'Polityka prywatności',
      'Privacy policy',
      'Jak przetwarzamy dane osobowe.',
      'How we process personal data.',
    ),
    blocks: [
      text('Uwaga', 'Note', DEMO_NOTE.pl, DEMO_NOTE.en),
      text(
        'Administrator danych',
        'Data controller',
        'Administratorem danych jest Korzeń sp. z o.o. (dane fikcyjne), ul. Przykładowa 12, 02-512 Warszawa. Dane przetwarzamy w celu realizacji zamówień, rezerwacji i sprzedaży voucherów (art. 6 ust. 1 lit. b RODO) oraz rozliczeń (art. 6 ust. 1 lit. c RODO).',
        'The data controller is Korzeń sp. z o.o. (fictional), ul. Przykładowa 12, 02-512 Warsaw. We process data to fulfil orders, bookings and voucher sales (Art. 6(1)(b) GDPR) and for accounting (Art. 6(1)(c) GDPR).',
      ),
      text(
        'Odbiorcy i okres przechowywania',
        'Recipients and retention',
        'Dane przekazujemy operatorowi płatności i dostawcy poczty e-mail. Dane zamówień przechowujemy przez okres wymagany przepisami podatkowymi. Masz prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania i wniesienia skargi do PUODO.',
        'We share data with our payment provider and e-mail provider. Order data is kept for the period required by tax law. You have the right to access, rectify, erase and restrict processing of your data and to lodge a complaint with the supervisory authority.',
      ),
    ],
  },
  {
    slug: 'cookies',
    title: { pl: 'Polityka cookies', en: 'Cookie policy' },
    seo: seo('Cookies', 'Cookies', 'Jakich ciasteczek używamy.', 'Which cookies we use.'),
    blocks: [
      text('Uwaga', 'Note', DEMO_NOTE.pl, DEMO_NOTE.en),
      text(
        'Jakich plików cookie używamy',
        'Cookies we use',
        'Używamy wyłącznie niezbędnych plików cookie: sesji panelu obsługi, ochrony przed CSRF oraz identyfikatora sesji demo (demo_sid), który pozwala pokazać Ci Twoje wiadomości w skrzynce demo. Statystyki odwiedzin zbieramy narzędziem, które nie używa cookies. Koszyk przechowujemy w localStorage Twojej przeglądarki.',
        'We only use strictly necessary cookies: the staff panel session, CSRF protection and the demo session id (demo_sid) used to show your messages in the demo inbox. Visit statistics are collected with a cookieless tool. Your cart is stored in your browser’s localStorage.',
      ),
    ],
  },
];
