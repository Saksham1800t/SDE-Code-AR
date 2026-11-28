import { useState } from 'react'
import { ProductCard } from './ProductCard'
import { CATEGORIES, PRODUCTS, type Category } from './products'
import styles from './DemoShopSite.module.css'

interface Order {
  quantity: number
  purchased: boolean
}

const NEW_ORDER: Order = { quantity: 1, purchased: false }

/** Local test storefront. A plain web page: it knows nothing about hands or AR. */
export function DemoShopSite() {
  const [category, setCategory] = useState<Category>('All')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [orders, setOrders] = useState<Record<string, Order>>({})

  const visible = PRODUCTS.filter((item) => category === 'All' || item.category === category)
  const bought = PRODUCTS.filter((item) => orders[item.id]?.purchased)
  const count = bought.reduce((sum, item) => sum + orders[item.id].quantity, 0)
  const total = bought.reduce((sum, item) => sum + item.price * orders[item.id].quantity, 0)

  const updateOrder = (id: string, change: (order: Order) => Partial<Order>) =>
    setOrders((current) => {
      const order = current[id] ?? NEW_ORDER
      return { ...current, [id]: { ...order, ...change(order) } }
    })

  return (
    <article className={styles.shop}>
      <header className={styles.header}>
        <span className={styles.brand}>AR SHOP</span>
        <span className={styles.cart}>
          Cart {count} · ${total}
        </span>
      </header>

      <nav className={styles.categories} aria-label="Categories">
        {CATEGORIES.map((name) => (
          <button
            key={name}
            type="button"
            className={styles.pill}
            aria-pressed={name === category}
            onClick={() => setCategory(name)}
          >
            {name}
          </button>
        ))}
      </nav>

      {/* Keyed by category, so a new list starts at the top. */}
      <ul key={category} className={styles.feed}>
        {visible.map((product) => {
          const order = orders[product.id] ?? NEW_ORDER
          return (
            <ProductCard
              key={product.id}
              product={product}
              selected={product.id === selectedId}
              quantity={order.quantity}
              purchased={order.purchased}
              onSelect={() =>
                setSelectedId((current) => (current === product.id ? null : product.id))
              }
              onQuantityChange={(quantity) => updateOrder(product.id, () => ({ quantity }))}
              onTogglePurchase={() =>
                updateOrder(product.id, ({ purchased }) => ({ purchased: !purchased }))
              }
            />
          )
        })}
      </ul>
    </article>
  )
}
