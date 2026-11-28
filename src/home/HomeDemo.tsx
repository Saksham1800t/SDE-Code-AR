import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import styles from '../pages/Home.module.css'
import { SAMPLES } from './content'
import type { DemoScene } from './demoScene'

/** A still drawing of the same scene, shown until the 3D one is ready, or instead. */
function Drawing() {
  return (
    <div className={styles.scene}>
      <div className={styles.floor} />
      <div className={styles.shadow} />
      <div className={styles.window}>
        <div className={styles.bar}>
          <i />
          <i />
          <i />
          <span>yourwebsite.com</span>
        </div>
        <div className={styles.content}>
          <div className={styles.banner} />
          <div className={styles.line} />
          <div className={styles.line} />
          <div className={styles.tiles}>
            <i />
            <i />
            <i />
          </div>
        </div>
        <div className={styles.arc} />
        <div className={styles.cursor} />
      </div>
      <div className={styles.handle} />
    </div>
  )
}

interface HomeDemoProps {
  /** Which sample website is in the window. */
  sample: number
  onSample: (sample: number) => void
  /** Lets the page put the window back and bring it into view. */
  ref: Ref<{ present: () => void }>
}

/** The movable website window, with the buttons that choose what it shows. */
export function HomeDemo({ sample, onSample, ref }: HomeDemoProps) {
  const box = useRef<HTMLDivElement>(null)
  const scene = useRef<DemoScene | null>(null)
  /** The sample wanted, also while the 3D code is still arriving. */
  const wanted = useRef(sample)
  const [ready, setReady] = useState(false)
  const [grabbed, setGrabbed] = useState(false)

  useEffect(() => {
    let gone = false
    // Loaded after the page, which can be read without it.
    import('./demoScene')
      .then(({ mountDemoScene }) => {
        if (gone || !box.current) return
        scene.current = mountDemoScene(box.current, SAMPLES[wanted.current], () => setGrabbed(true))
        setReady(true)
      })
      .catch((error) => console.warn('The 3D picture could not be shown', error))
    return () => {
      gone = true
      scene.current?.dispose()
      scene.current = null
      setReady(false)
    }
  }, [])

  useEffect(() => {
    wanted.current = sample
    scene.current?.show(SAMPLES[sample])
  }, [sample])

  useImperativeHandle(
    ref,
    () => ({
      present() {
        scene.current?.reset()
        box.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      },
    }),
    [],
  )

  return (
    <div>
      <div
        ref={box}
        className={styles.stage}
        data-ready={ready}
        role="img"
        aria-label="A sample website floating in a room, which can be moved, resized and turned"
      >
        {!ready && <Drawing />}
        {ready && !grabbed && (
          <p className={styles.tip}>Drag: window moves · corner resizes · room turns</p>
        )}
      </div>
      <div className={styles.picker} role="group" aria-label="Sample website">
        <span>Sample website:</span>
        {SAMPLES.map(({ label }, index) => (
          <button
            key={label}
            type="button"
            aria-pressed={index === sample}
            onClick={() => onSample(index)}
          >
            {label}
          </button>
        ))}
        <button type="button" className={styles.reset} onClick={() => scene.current?.reset()}>
          Reset
        </button>
      </div>
    </div>
  )
}
