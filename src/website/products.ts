/** Demo catalogue for the local test storefront. */
export const CATEGORIES = ['All', 'Audio', 'Wear', 'Home'] as const

export type Category = (typeof CATEGORIES)[number]

export interface Product {
  id: string
  name: string
  tagline: string
  price: number
  category: Exclude<Category, 'All'>
  icon: string
}

export const PRODUCTS: readonly Product[] = [
  { id: 'headphones', name: 'Orbit Headphones', tagline: 'Wireless, 40-hour battery', price: 49, category: 'Audio', icon: '🎧' },
  { id: 'watch', name: 'Pulse Watch', tagline: 'Heart rate and sleep tracking', price: 89, category: 'Wear', icon: '⌚' },
  { id: 'lamp', name: 'Halo Lamp', tagline: 'Dimmable warm to cool light', price: 35, category: 'Home', icon: '💡' },
  { id: 'speaker', name: 'Pebble Speaker', tagline: 'Pocket size, water resistant', price: 29, category: 'Audio', icon: '🔊' },
  { id: 'glasses', name: 'Glare Shades', tagline: 'Polarized, UV400 lenses', price: 25, category: 'Wear', icon: '🕶️' },
  { id: 'plant', name: 'Desk Plant', tagline: 'Low-light friendly, with pot', price: 18, category: 'Home', icon: '🪴' },
  { id: 'microphone', name: 'Studio Mic', tagline: 'USB, with desk stand', price: 59, category: 'Audio', icon: '🎙️' },
  { id: 'backpack', name: 'Day Backpack', tagline: '18 litres, laptop sleeve', price: 45, category: 'Wear', icon: '🎒' },
  { id: 'mug', name: 'Heat Mug', tagline: 'Keeps drinks warm for hours', price: 22, category: 'Home', icon: '☕' },
]
