/**
 * The front page's words, sample websites and pictures. Search engines read the same
 * words, so say only what the app does. Sample businesses are made up.
 */

export interface Sample {
  label: string
  /** The sample website drawn in the window. */
  address: string
  brand: string
  headline: [string, string]
  action: string
  colors: [string, string]
  cards: [string, string][]
  /** How such a business would use the app, shown under the window. */
  flowTitle: string
  steps: [string, string][]
}

export const SAMPLES: Sample[] = [
  {
    label: 'Café',
    address: 'brewhouse.example',
    brand: 'Brewhouse',
    headline: ['Fresh coffee,', 'roasted daily'],
    action: 'See the menu',
    colors: ['#8a4b2a', '#e08a3c'],
    cards: [
      ['Espresso', 'Rich and short'],
      ['Flat white', 'Smooth and milky'],
      ['Cold brew', 'Steeped overnight'],
    ],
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
    headline: ['New season', 'sneakers'],
    action: 'Shop now',
    colors: ['#1a2f9e', '#2f7bff'],
    cards: [
      ['Runner', 'Light on the road'],
      ['Court', 'Classic leather'],
      ['Trail', 'Grip for rough ground'],
    ],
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
    brand: 'Ava Studio',
    headline: ['Design people', 'remember'],
    action: 'View work',
    colors: ['#0f5b52', '#23b89a'],
    cards: [
      ['Branding', 'Names and logos'],
      ['Websites', 'Fast and clear'],
      ['Print', 'Posters and menus'],
    ],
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
    headline: ['Set up in', 'three steps'],
    action: 'Start',
    colors: ['#3a2b8f', '#7a63e6'],
    cards: [
      ['Plug in', 'Any wall socket'],
      ['Pair', 'Open Bluetooth'],
      ['Play', 'Pick your music'],
    ],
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
