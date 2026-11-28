import { BRAND_LOGO_URL } from '../config/constants'
import styles from './Watermark.module.css'

/** The brand badge in a corner of the camera view. It never takes input. */
export function Watermark({ text }: { text: string }) {
  return (
    <div className={styles.badge}>
      <img src={BRAND_LOGO_URL} alt="" width="22" height="22" />
      {text}
    </div>
  )
}
