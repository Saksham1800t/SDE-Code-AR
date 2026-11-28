/**
 * The front page's words, sample websites and pictures. Search engines read the same
 * words, so say only what the app does. Sample businesses are made up.
 */

export type SamplePage =
  | { kind: 'menu'; title: string; note: string; items: [string, string, string][]; action: string }
  | { kind: 'shop'; title: string; note: string; products: [string, string, string][]; action: string }
  | { kind: 'work'; title: string; note: string; pieces: [string, string, string][] }
  | { kind: 'guide'; title: string; steps: [string, string][]; done: number; action: string }

export interface Sample {
  label: string
  /** The sample website drawn in the window. */
  address: string
  brand: string
  links: string[]
  /** The page’s background, and the colour of the website’s name. */
  paper: string
  ink: string
  page: SamplePage
  /** How such a business would use the app, shown under the window. */
  flowTitle: string
  steps: [string, string][]
}

export const SAMPLES: Sample[] = [
  {
    label: 'Café',
    address: 'brewhouse.example',
    brand: 'Brewhouse',
    links: ['Menu', 'Visit', 'Order'],
    paper: '#fbf4ea',
    ink: '#5b3420',
    page: {
      kind: 'menu',
      title: 'Today’s menu',
      note: 'Fresh from seven in the morning',
      items: [
        ['Espresso', 'Rich and short', '2.50'],
        ['Flat white', 'Smooth and milky', '3.50'],
        ['Cold brew', 'Steeped overnight', '4.00'],
        ['Banana bread', 'Baked today, served warm', '3.00'],
        ['Cinnamon bun', 'With soft icing', '3.20'],
      ],
      action: 'Order at your table',
    },
    flowTitle: 'How a café uses SDE View',
    steps: [
      ['We add your menu page', 'Send us your café’s website address.'],
      ['You get a table card code', 'Print it and stand one on each table.'],
      ['Guests scan and browse', 'The menu floats above their table.'],
    ],
  },
  {
    label: 'Shop',
    address: 'stride.example',
    brand: 'Stride',
    links: ['New', 'Men', 'Women'],
    paper: '#ffffff',
    ink: '#15161a',
    page: {
      kind: 'shop',
      title: 'New arrivals',
      note: 'Light shoes for long days',
      products: [
        ['Runner', '59.00', '#2457ff'],
        ['Court', '49.00', '#e0763c'],
        ['Trail', '72.00', '#1f8a6d'],
      ],
      action: 'Shop now',
    },
    flowTitle: 'How a shop uses SDE View',
    steps: [
      ['We add your shop’s website', 'Send us the page with your new arrivals.'],
      ['You get a window poster code', 'Print it and put it behind the glass.'],
      ['Passers-by scan and browse', 'Even after closing time.'],
    ],
  },
  {
    label: 'Portfolio',
    address: 'ava.example',
    brand: 'Ava Rao',
    links: ['Work', 'About', 'Contact'],
    paper: '#ffffff',
    ink: '#0f5b52',
    page: {
      kind: 'work',
      title: 'Design people remember.',
      note: 'Selected work by a brand designer',
      pieces: [
        ['Juice labels', '#0f5b52', '#23b89a'],
        ['Run club', '#c4521c', '#f09a3e'],
        ['Peak festival', '#1a2f9e', '#2f7bff'],
        ['Radio station', '#9e2650', '#e0607f'],
        ['App icons', '#3a2b8f', '#7a63e6'],
        ['Surf school', '#0b6285', '#27a9c9'],
      ],
    },
    flowTitle: 'How a designer uses SDE View',
    steps: [
      ['We add your portfolio', 'Send us the address of your work page.'],
      ['You get a visiting card code', 'Print it on your cards or event stand.'],
      ['People scan and explore', 'Your work opens in front of them.'],
    ],
  },
  {
    label: 'Product',
    address: 'echo.example',
    brand: 'Echo',
    links: ['Guide', 'Support'],
    paper: '#ffffff',
    ink: '#3a2b8f',
    page: {
      kind: 'guide',
      title: 'Set up in 3 steps',
      steps: [
        ['Plug it in', 'Use any wall socket'],
        ['Pair your phone', 'Open Bluetooth and choose Echo'],
        ['Play music', 'Pick a song and press play'],
      ],
      done: 1,
      action: 'Next step',
    },
    flowTitle: 'How a product maker uses SDE View',
    steps: [
      ['We add your product page', 'Send us the address of your setup guide.'],
      ['You get a packaging code', 'Print it on the box.'],
      ['Buyers scan and follow along', 'The guide floats beside the product.'],
    ],
  },
]

/** The sample shown first: the shop. */
export const FIRST_SAMPLE = 1

export const GESTURES = [
  {
    picture: '/home/hand-point.webp',
    title: 'Point',
    text: 'Raise your index finger to move the cursor and highlight buttons.',
  },
  {
    picture: '/home/hand-pinch.webp',
    title: 'Pinch',
    text: 'Touch your thumb and finger together to click.',
  },
  {
    picture: '/home/hand-scroll.webp',
    title: 'Scroll',
    text: 'Raise two fingers and move your hand up or down.',
  },
  {
    picture: '/home/hand-move.webp',
    title: 'Move and resize',
    text: 'Pinch the bar to move the window, or the corner to change its size.',
  },
]

export const USES = [
  {
    picture: '/home/use-shop.svg',
    drawing: 'A shop window with a QR code poster, and the shop website floating beside it',
    title: 'Shop windows and posters',
    text: 'People outside scan the code and browse, even after closing time.',
    example: 'A shoe shop puts a code in its window, so passers-by can see new arrivals at night.',
    sample: 1,
  },
  {
    picture: '/home/use-menu.svg',
    drawing: 'A café table with a QR code card, and the menu floating above it',
    title: 'Menus and table cards',
    text: 'A restaurant shows its menu floating above the table.',
    example: 'A café puts a card on each table that opens today’s menu.',
    sample: 0,
  },
  {
    picture: '/home/use-packaging.svg',
    drawing: 'A product box with a QR code, and the setup guide floating above it',
    title: 'Product packaging',
    text: 'A code on the box opens the product page in the room.',
    example: 'A speaker maker prints a code on the box that opens the setup guide.',
    sample: 3,
  },
  {
    picture: '/home/use-portfolio.svg',
    drawing: 'A visiting card with a QR code, and a portfolio floating above it',
    title: 'Events and portfolios',
    text: 'Make a stand or a visiting card something people remember.',
    example: 'A designer adds a code to a visiting card that opens recent work.',
    sample: 2,
  },
]

export const NEEDS: [string, string][] = [
  ['A secure address', 'Your website must open with https://.'],
  ['Permission to be shown', 'It must allow being displayed inside another page. We test this for you.'],
  ['One line for hand control', 'Add our script to point, pinch and scroll inside your website.'],
]

export const QUESTIONS: [string, string][] = [
  [
    'Do visitors need to install an app?',
    'No. They scan the QR code and the page opens in Google Chrome.',
  ],
  [
    'Which phones does it work on?',
    'Android phones with Chrome. On an iPhone or another browser, visitors get a button to open your website.',
  ],
  [
    'Is the camera video uploaded?',
    'No. The camera picture is processed on the phone and stays there.',
  ],
  [
    'Will my website stand on a real surface?',
    'Where Chrome supports AR, yes: visitors place it above a table or floor. Otherwise it floats over the camera view.',
  ],
  [
    'How do I get it for my website?',
    'Send us your website address. We set it up and give you a link and a QR code.',
  ],
]
