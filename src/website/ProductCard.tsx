import type { Product } from './products'
import styles from './DemoShopSite.module.css'

const MIN_QUANTITY = 1
const MAX_QUANTITY = 9

interface ProductCardProps {
  product: Product
  selected: boolean
  quantity: number
  purchased: boolean
  onSelect: () => void
  onQuantityChange: (quantity: number) => void
  onTogglePurchase: () => void
}

/** One item in the feed. Selecting it reveals the details and quantity stepper. */
export function ProductCard({
  product,
  selected,
  quantity,
  purchased,
  onSelect,
  onQuantityChange,
  onTogglePurchase,
}: ProductCardProps) {
  return (
    <li className={styles.card} data-selected={selected}>
      <button type="button" className={styles.summary} aria-expanded={selected} onClick={onSelect}>
        <span className={styles.icon} aria-hidden="true">
          {product.icon}
        </span>
        <span className={styles.name}>{product.name}</span>
        <span className={styles.price}>${product.price}</span>
      </button>

      {selected && (
        <div className={styles.details}>
          <p className={styles.tagline}>{product.tagline}</p>
          <div className={styles.stepper} role="group" aria-label="Quantity">
            <button
              type="button"
              className={styles.step}
              aria-label="Decrease quantity"
              disabled={quantity === MIN_QUANTITY}
              onClick={() => onQuantityChange(Math.max(MIN_QUANTITY, quantity - 1))}
            >
              −
            </button>
            <output className={styles.quantity}>{quantity}</output>
            <button
              type="button"
              className={styles.step}
              aria-label="Increase quantity"
              disabled={quantity === MAX_QUANTITY}
              onClick={() => onQuantityChange(Math.min(MAX_QUANTITY, quantity + 1))}
            >
              +
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        className={styles.buy}
        aria-pressed={purchased}
        aria-label={`${purchased ? 'Purchased' : 'Buy'} ${product.name}`}
        onClick={onTogglePurchase}
      >
        {purchased ? 'PURCHASED ✓' : 'BUY NOW'}
      </button>
    </li>
  )
}
