import type { Allergen, MenuCategory, MenuItem, MenuTag, OptionGroup } from '@korzen/contracts';

// Demo menu for Korzeń (spec §1.1). Prices in grosze.

export const CATEGORIES: MenuCategory[] = [
  {
    slug: 'lunch',
    name: { pl: 'Lunch', en: 'Lunch' },
    order: 1,
    visible: true,
    channel: 'both',
    availability: [{ days: [1, 2, 3, 4, 5], from: '12:00', to: '16:00' }],
    hot: true,
  },
  {
    slug: 'na-start',
    name: { pl: 'Na start', en: 'Starters' },
    order: 2,
    visible: true,
    channel: 'both',
    availability: [],
    hot: false,
  },
  {
    slug: 'zupy',
    name: { pl: 'Zupy', en: 'Soups' },
    order: 3,
    visible: true,
    channel: 'both',
    availability: [],
    hot: true,
  },
  {
    slug: 'dania-glowne',
    name: { pl: 'Dania główne', en: 'Mains' },
    order: 4,
    visible: true,
    channel: 'both',
    availability: [],
    hot: true,
  },
  {
    slug: 'brunch',
    name: { pl: 'Brunch', en: 'Brunch' },
    order: 5,
    visible: true,
    channel: 'both',
    availability: [
      { days: [6], from: '12:00', to: '15:00' },
      { days: [7], from: '10:00', to: '15:00' },
    ],
    hot: true,
  },
  {
    slug: 'desery',
    name: { pl: 'Desery', en: 'Desserts' },
    order: 6,
    visible: true,
    channel: 'both',
    availability: [],
    hot: false,
  },
  {
    slug: 'napoje',
    name: { pl: 'Napoje', en: 'Drinks' },
    order: 7,
    visible: true,
    channel: 'both',
    availability: [],
    hot: false,
  },
];

interface ItemSeed {
  slug: string;
  category: string;
  name: [string, string];
  description: [string, string];
  price: number;
  portion: string;
  allergens?: Allergen[];
  tags?: MenuTag[];
  channel?: MenuItem['channel'];
  status?: MenuItem['status'];
  featured?: boolean;
  optionGroups?: OptionGroup[];
}

const og = (
  id: string,
  name: [string, string],
  type: 'single' | 'multiple',
  required: boolean,
  max: number,
  options: [string, string, string, number][],
): OptionGroup => ({
  id,
  name: { pl: name[0], en: name[1] },
  type,
  required,
  min: required ? 1 : 0,
  max,
  options: options.map(([oid, pl, en, priceDelta]) => ({ id: oid, name: { pl, en }, priceDelta })),
});

const SEED: ItemSeed[] = [
  // Lunch
  {
    slug: 'zestaw-dnia',
    category: 'lunch',
    name: ['Zestaw dnia', 'Set lunch of the day'],
    description: [
      'Zupa i danie główne z dzisiejszej karty lunchowej. Codziennie inny zestaw — sprawdź „Lunch dnia”.',
      "Soup and a main course from today's lunch card. Different every day — see “Lunch of the day”.",
    ],
    price: 3900,
    portion: '300 ml + 350 g',
    allergens: ['gluten', 'celery'],
    tags: ['seasonal'],
    featured: true,
  },
  // Starters
  {
    slug: 'hummus-z-dyni',
    category: 'na-start',
    name: ['Hummus z pieczonej dyni, dukkah, zakwas', 'Roasted pumpkin hummus, dukkah, sourdough'],
    description: [
      'Kremowy hummus z ciecierzycy i pieczonej dyni hokkaido, posypany dukkah z orzechami laskowymi. Podajemy z grzanką z naszego zakwasu.',
      'Creamy chickpea and roasted hokkaido pumpkin hummus topped with hazelnut dukkah. Served with toasted house sourdough.',
    ],
    price: 2900,
    portion: '220 g',
    allergens: ['gluten', 'sesame', 'nuts'],
    tags: ['contains_nuts', 'seasonal'],
    featured: true,
  },
  {
    slug: 'tatar-z-buraka',
    category: 'na-start',
    name: ['Tatar z buraka, kapary, żółtko z nerkowców', 'Beetroot tartare, capers, cashew “yolk”'],
    description: [
      'Pieczony burak siekany na ostro z kaparami, ogórkiem kiszonym i szalotką, z kremowym „żółtkiem” z nerkowców i kurkumy.',
      'Roasted beetroot chopped with capers, pickled cucumber and shallot, finished with a creamy cashew-turmeric “yolk”.',
    ],
    price: 3400,
    portion: '180 g',
    allergens: ['nuts', 'mustard', 'sulphites'],
    tags: ['gluten_free', 'contains_nuts', 'soy_free'],
    featured: true,
  },
  {
    slug: 'pierogi-z-kapusta',
    category: 'na-start',
    name: [
      'Pierogi z kapustą kiszoną i grzybami (6 szt.)',
      'Sauerkraut & mushroom pierogi (6 pcs)',
    ],
    description: [
      'Ręcznie lepione pierogi z kiszoną kapustą i suszonymi borowikami, z cebulką karmelizowaną na oleju lnianym.',
      'Hand-made dumplings filled with sauerkraut and dried porcini, topped with onions caramelised in linseed oil.',
    ],
    price: 3200,
    portion: '6 szt. / 270 g',
    allergens: ['gluten'],
    tags: ['soy_free'],
  },
  {
    slug: 'pieczywo-na-zakwasie',
    category: 'na-start',
    name: ['Pieczywo na zakwasie z masłem miso', 'Sourdough bread with miso butter'],
    description: [
      'Dwie kromki żytnio-pszennego chleba z naszej piekarni i roślinne masło z białym miso.',
      'Two slices of rye-wheat sourdough from our bakery with plant butter and white miso.',
    ],
    price: 1400,
    portion: '120 g',
    allergens: ['gluten', 'soy'],
  },
  {
    slug: 'kimchi-domowe',
    category: 'na-start',
    name: ['Kimchi domowe', 'House kimchi'],
    description: [
      'Kapusta pekińska fermentowana przez trzy tygodnie z gochugaru, imbirem i rzodkwią — bez sosu rybnego.',
      'Napa cabbage fermented for three weeks with gochugaru, ginger and radish — no fish sauce.',
    ],
    price: 1200,
    portion: '120 g',
    allergens: [],
    tags: ['gluten_free', 'spicy', 'soy_free'],
  },
  // Soups
  {
    slug: 'zurek-na-zakwasie',
    category: 'zupy',
    name: ['Żurek na zakwasie z wędzonym tofu', 'Sour rye soup with smoked tofu'],
    description: [
      'Klasyczny żurek na własnym zakwasie żytnim, z majerankiem, ziemniakami i wędzonym tofu zamiast kiełbasy.',
      'Classic Polish sour rye soup on our own starter, with marjoram, potatoes and smoked tofu instead of sausage.',
    ],
    price: 2400,
    portion: '350 ml',
    allergens: ['gluten', 'soy', 'celery', 'mustard'],
    featured: true,
  },
  {
    slug: 'krem-z-papryki',
    category: 'zupy',
    name: ['Krem z pieczonej papryki, mleko kokosowe', 'Roasted pepper soup, coconut milk'],
    description: [
      'Aksamitny krem z pieczonej czerwonej papryki z mlekiem kokosowym, wędzoną papryką i prażonymi pestkami dyni.',
      'Velvety roasted red pepper soup with coconut milk, smoked paprika and toasted pumpkin seeds.',
    ],
    price: 2200,
    portion: '350 ml',
    allergens: ['celery'],
    tags: ['gluten_free', 'soy_free'],
  },
  {
    slug: 'barszcz-z-uszkami',
    category: 'zupy',
    name: ['Barszcz czerwony z uszkami grzybowymi', 'Clear beetroot soup with mushroom dumplings'],
    description: [
      'Barszcz na zakwasie buraczanym z 8 uszkami z leśnymi grzybami.',
      'Fermented beetroot broth with eight wild mushroom dumplings.',
    ],
    price: 2300,
    portion: '300 ml',
    allergens: ['gluten', 'celery'],
    tags: ['seasonal', 'soy_free'],
  },
  // Mains
  {
    slug: 'burger-korzen',
    category: 'dania-glowne',
    name: ['Burger „Korzeń”', '“Korzeń” burger'],
    description: [
      'Kotlet z czarnej fasoli i buraka, wędzony majonez, pikle z ogórka, rukola, bułka na zakwasie.',
      'Black bean and beetroot patty, smoked mayo, cucumber pickles, rocket, sourdough bun.',
    ],
    price: 4400,
    portion: '380 g',
    allergens: ['gluten', 'soy', 'mustard', 'sesame'],
    featured: true,
    optionGroups: [
      og('dodatki', ['Dodatki', 'Extras'], 'multiple', false, 3, [
        ['frytki-z-batatow', 'Frytki z batatów', 'Sweet potato fries', 1200],
        ['weganski-ser', 'Wegański ser', 'Vegan cheese', 600],
        ['jalapeno', 'Jalapeño', 'Jalapeño', 300],
      ]),
      og('bez', ['Bez', 'Without'], 'multiple', false, 2, [
        ['bez-cebuli', 'Bez cebuli', 'No onion', 0],
        ['bez-sosu', 'Bez sosu', 'No sauce', 0],
      ]),
    ],
  },
  {
    slug: 'bowl-z-kimchi',
    category: 'dania-glowne',
    name: ['Bowl z kimchi, tempeh, ryż jaśminowy', 'Kimchi bowl, tempeh, jasmine rice'],
    description: [
      'Ryż jaśminowy, nasze kimchi, marynowane warzywa, edamame, sos gochujang i wybrane białko.',
      'Jasmine rice, house kimchi, pickled vegetables, edamame, gochujang sauce and your protein of choice.',
    ],
    price: 4200,
    portion: '450 g',
    allergens: ['soy', 'sesame', 'gluten'],
    tags: ['spicy'],
    featured: true,
    optionGroups: [
      og('bialko', ['Białko', 'Protein'], 'single', true, 1, [
        ['tempeh', 'Tempeh', 'Tempeh', 0],
        ['tofu-wedzone', 'Tofu wędzone', 'Smoked tofu', 0],
        ['ciecierzyca', 'Ciecierzyca', 'Chickpeas', 0],
      ]),
    ],
  },
  {
    slug: 'gnocchi-z-dyni',
    category: 'dania-glowne',
    name: ['Gnocchi z dyni, szałwia, orzechy laskowe', 'Pumpkin gnocchi, sage, hazelnuts'],
    description: [
      'Domowe gnocchi z pieczonej dyni na brązowym maśle roślinnym z chrupiącą szałwią i prażonymi orzechami laskowymi.',
      'House pumpkin gnocchi in brown plant butter with crispy sage and toasted hazelnuts.',
    ],
    price: 4600,
    portion: '320 g',
    allergens: ['gluten', 'nuts'],
    tags: ['contains_nuts', 'seasonal', 'soy_free'],
    featured: true,
  },
  {
    slug: 'kotlet-z-boczniakow',
    category: 'dania-glowne',
    name: ['Kotlet z boczniaków, puree, mizeria', 'Oyster mushroom cutlet, mash, cucumber salad'],
    description: [
      'Chrupiący kotlet z boczniaków w panko, puree ziemniaczane z koperkiem i mizeria na jogurcie owsianym.',
      'Crispy panko-coated oyster mushroom cutlet, dill mash and cucumber salad with oat yoghurt.',
    ],
    price: 4500,
    portion: '420 g',
    allergens: ['gluten', 'mustard'],
    tags: ['soy_free'],
  },
  {
    slug: 'curry-z-ciecierzycy',
    category: 'dania-glowne',
    name: ['Curry z ciecierzycy i szpinaku', 'Chickpea & spinach curry'],
    description: [
      'Rozgrzewające curry z ciecierzycą, szpinakiem i mlekiem kokosowym, podawane z ryżem basmati i kolendrą.',
      'Warming chickpea, spinach and coconut curry served with basmati rice and coriander.',
    ],
    price: 4100,
    portion: '420 g',
    allergens: ['celery', 'mustard'],
    tags: ['gluten_free', 'spicy', 'soy_free'],
  },
  {
    slug: 'placki-z-gulaszem',
    category: 'dania-glowne',
    name: ['Placki ziemniaczane z gulaszem grzybowym', 'Potato pancakes with mushroom goulash'],
    description: [
      'Trzy chrupiące placki ziemniaczane z gulaszem z pieczarek i boczniaków na słodkiej papryce.',
      'Three crispy potato pancakes with a paprika goulash of button and oyster mushrooms.',
    ],
    price: 4300,
    portion: '400 g',
    allergens: ['gluten', 'celery'],
    tags: ['soy_free'],
  },
  {
    slug: 'peczotto-z-burakiem',
    category: 'dania-glowne',
    name: ['Pęczotto z burakiem i chrzanem', 'Pearl barley “risotto” with beetroot & horseradish'],
    description: [
      'Kasza pęczak gotowana jak risotto na bulionie warzywnym, z pieczonym burakiem, chrzanem i natką.',
      'Pearl barley cooked risotto-style in vegetable stock with roasted beetroot, horseradish and parsley.',
    ],
    price: 4200,
    portion: '380 g',
    allergens: ['gluten', 'celery', 'sulphites'],
    tags: ['seasonal', 'new'],
    status: 'unavailable',
  },
  // Brunch
  {
    slug: 'szakszuka-z-tofu',
    category: 'brunch',
    name: ['Szakszuka z tofu', 'Tofu shakshuka'],
    description: [
      'Pikantny sos pomidorowy z papryką i kuminem, jedwabiste tofu, zioła i pieczywo na zakwasie.',
      'Spicy tomato and pepper sauce with cumin, silken tofu, herbs and sourdough.',
    ],
    price: 3600,
    portion: '400 g',
    allergens: ['soy', 'gluten'],
    tags: ['spicy'],
  },
  {
    slug: 'pancakes-z-jagodami',
    category: 'brunch',
    name: ['Pancakes z jagodami i syropem klonowym', 'Blueberry pancakes with maple syrup'],
    description: [
      'Puszyste pancakes na maślance owsianej z jagodami i prawdziwym syropem klonowym.',
      'Fluffy oat-buttermilk pancakes with blueberries and real maple syrup.',
    ],
    price: 3200,
    portion: '300 g',
    allergens: ['gluten'],
    tags: ['soy_free'],
    optionGroups: [
      og('extra', ['Dodatki', 'Extras'], 'multiple', false, 2, [
        ['maslo-orzechowe', 'Masło orzechowe', 'Peanut butter', 400],
        ['owoce', 'Świeże owoce', 'Fresh fruit', 500],
      ]),
    ],
  },
  {
    slug: 'kanapka-z-losiem-z-marchwi',
    category: 'brunch',
    name: ['Kanapka z „łososiem” z marchwi', 'Carrot “lox” sandwich'],
    description: [
      'Marchew wędzona i marynowana jak łosoś, serek z nerkowców, kapary i koperek na chlebie żytnim.',
      'Smoked and cured carrot “lox”, cashew cream cheese, capers and dill on rye.',
    ],
    price: 3400,
    portion: '260 g',
    allergens: ['gluten', 'nuts'],
    tags: ['contains_nuts'],
  },
  {
    slug: 'owsianka-z-jablkiem',
    category: 'brunch',
    name: ['Owsianka z pieczonym jabłkiem', 'Porridge with baked apple'],
    description: [
      'Owsianka na mleku owsianym z pieczonym jabłkiem z Grójca, cynamonem i prażonymi pestkami.',
      'Oat milk porridge with a baked Grójec apple, cinnamon and toasted seeds.',
    ],
    price: 2600,
    portion: '350 g',
    allergens: ['gluten'],
    tags: ['soy_free'],
  },
  // Desserts
  {
    slug: 'sernik-z-nerkowcow',
    category: 'desery',
    name: ['Sernik z nerkowców', 'Cashew cheesecake'],
    description: [
      'Kremowy sernik na zimno z nerkowców na spodzie z daktyli i orzechów, z sosem z czarnej porzeczki.',
      'Creamy no-bake cashew cheesecake on a date and nut base with blackcurrant coulis.',
    ],
    price: 2400,
    portion: '140 g',
    allergens: ['nuts'],
    tags: ['gluten_free', 'contains_nuts', 'soy_free'],
    featured: true,
  },
  {
    slug: 'mus-czekoladowy',
    category: 'desery',
    name: ['Mus czekoladowy z aquafaby', 'Aquafaba chocolate mousse'],
    description: [
      'Lekki mus z gorzkiej czekolady 70% na pianie z aquafaby, z solą morską i oliwą.',
      'Light 70% dark chocolate mousse whipped with aquafaba, sea salt and olive oil.',
    ],
    price: 2200,
    portion: '120 g',
    allergens: ['soy'],
    tags: ['gluten_free'],
  },
  {
    slug: 'szarlotka-na-cieplo',
    category: 'desery',
    name: ['Szarlotka na ciepło z lodami owsianymi', 'Warm apple pie with oat ice cream'],
    description: [
      'Kruche ciasto, dużo jabłek i cynamonu, podawana na ciepło z gałką lodów owsianych.',
      'Shortcrust, lots of apples and cinnamon, served warm with a scoop of oat ice cream.',
    ],
    price: 2500,
    portion: '200 g',
    allergens: ['gluten'],
    tags: ['soy_free'],
  },
  {
    slug: 'lody-owsiane',
    category: 'desery',
    name: ['Lody owsiane (2 gałki)', 'Oat ice cream (2 scoops)'],
    description: [
      'Wanilia z Madagaskaru i słony karmel — robione na miejscu.',
      'Madagascar vanilla and salted caramel — made in house.',
    ],
    price: 1600,
    portion: '2 × 60 g',
    allergens: ['gluten'],
    tags: ['soy_free'],
  },
  // Drinks
  {
    slug: 'kombucha-wlasna',
    category: 'napoje',
    name: ['Kombucha własna', 'House kombucha'],
    description: [
      'Fermentowana herbata z naszej piwniczki — imbirowa albo hibiskusowa.',
      'Fermented tea from our cellar — ginger or hibiscus.',
    ],
    price: 1600,
    portion: '330 ml',
    allergens: [],
    tags: ['gluten_free', 'soy_free'],
    optionGroups: [
      og('smak', ['Smak', 'Flavour'], 'single', true, 1, [
        ['imbir', 'Imbir', 'Ginger', 0],
        ['hibiskus', 'Hibiskus', 'Hibiscus', 0],
      ]),
    ],
  },
  {
    slug: 'lemoniada-sezonowa',
    category: 'napoje',
    name: ['Lemoniada sezonowa', 'Seasonal lemonade'],
    description: [
      'Teraz: pigwa, rozmaryn i syrop z agawy.',
      'Now: quince, rosemary and agave syrup.',
    ],
    price: 1500,
    portion: '400 ml',
    allergens: [],
    tags: ['gluten_free', 'soy_free', 'seasonal'],
  },
  {
    slug: 'espresso',
    category: 'napoje',
    name: ['Espresso', 'Espresso'],
    description: ['Single origin z palarni na Pradze.', 'Single origin from a Praga roastery.'],
    price: 1000,
    portion: '30 ml',
    allergens: [],
    tags: ['gluten_free', 'soy_free'],
    channel: 'dine_in',
  },
  {
    slug: 'flat-white',
    category: 'napoje',
    name: ['Flat white na owsianym', 'Oat flat white'],
    description: ['Podwójne espresso z mlekiem roślinnym.', 'Double espresso with plant milk.'],
    price: 1600,
    portion: '200 ml',
    allergens: ['gluten'],
    channel: 'dine_in',
    optionGroups: [
      og('mleko', ['Mleko', 'Milk'], 'single', true, 1, [
        ['owsiane', 'Owsiane', 'Oat', 0],
        ['sojowe', 'Sojowe', 'Soy', 0],
        ['migdalowe', 'Migdałowe', 'Almond', 200],
      ]),
    ],
  },
  {
    slug: 'herbata-lisciasta',
    category: 'napoje',
    name: ['Herbata liściasta', 'Loose-leaf tea'],
    description: [
      'Czarna, zielona albo napar z suszu z naszego ogrodu.',
      'Black, green or an infusion from our garden.',
    ],
    price: 1200,
    portion: '400 ml',
    allergens: [],
    tags: ['gluten_free', 'soy_free'],
    channel: 'dine_in',
  },
  {
    slug: 'wino-biale-kieliszek',
    category: 'napoje',
    name: ['Wino naturalne białe (kieliszek)', 'Natural white wine (glass)'],
    description: [
      'Solaris z małej winnicy nad Wisłą. Zapytaj obsługę o aktualne butelki.',
      'Solaris from a small Vistula vineyard.',
    ],
    price: 2800,
    portion: '150 ml',
    allergens: ['sulphites'],
    tags: ['gluten_free', 'soy_free'],
    channel: 'dine_in',
  },
  {
    slug: 'wino-pomaranczowe-kieliszek',
    category: 'napoje',
    name: ['Wino pomarańczowe (kieliszek)', 'Orange wine (glass)'],
    description: [
      'Maceracja na skórkach, 3 tygodnie. Dla odważnych.',
      'Skin contact for 3 weeks. For the curious.',
    ],
    price: 3600,
    portion: '150 ml',
    allergens: ['sulphites'],
    tags: ['gluten_free', 'soy_free'],
    channel: 'dine_in',
  },
  {
    slug: 'woda-z-mieta',
    category: 'napoje',
    name: ['Woda filtrowana z miętą', 'Filtered water with mint'],
    description: ['Karafka 0,5 l. Bez plastiku.', '0.5 l carafe. No plastic.'],
    price: 600,
    portion: '500 ml',
    allergens: [],
    tags: ['gluten_free', 'soy_free'],
  },
];

export const MENU_ITEMS: MenuItem[] = SEED.map((s) => ({
  id: s.slug,
  slug: s.slug,
  category: s.category,
  name: { pl: s.name[0], en: s.name[1] },
  description: { pl: s.description[0], en: s.description[1] },
  price: s.price,
  portion: s.portion,
  image: null,
  tags: s.tags ?? [],
  allergens: s.allergens ?? [],
  status: s.status ?? 'visible',
  channel: s.channel ?? 'both',
  featured: s.featured ?? false,
  optionGroups: s.optionGroups ?? [],
}));

/** Rotating weekday lunches (Mon..Fri). */
export const LUNCH_ROTATION: { soup: [string, string]; main: [string, string] }[] = [
  {
    soup: ['Krupnik z kaszą jęczmienną', 'Barley soup'],
    main: [
      'Gołąbki z kaszą gryczaną w sosie pomidorowym',
      'Buckwheat cabbage rolls in tomato sauce',
    ],
  },
  {
    soup: ['Pomidorowa z ryżem', 'Tomato soup with rice'],
    main: [
      'Kotlet z kalafiora, kopytka, surówka z kapusty',
      'Cauliflower cutlet, potato dumplings, slaw',
    ],
  },
  {
    soup: ['Ogórkowa', 'Pickled cucumber soup'],
    main: ['Dal z soczewicy, ryż, chutney z mango', 'Lentil dal, rice, mango chutney'],
  },
  {
    soup: ['Grochówka z wędzoną papryką', 'Split pea soup with smoked paprika'],
    main: ['Leniwe z masłem i bułką tartą', 'Lazy dumplings with butter and breadcrumbs'],
  },
  {
    soup: ['Zupa z soczewicy i dyni', 'Lentil & pumpkin soup'],
    main: ['Pierogi ruskie z cebulką', 'Potato & “cheese” pierogi'],
  },
];
