import { useState } from 'react'
import { BRAND_NAME } from '../../config/constants'
import styles from './Admin.module.css'
import { astroLine, frameHeader, nextLines, scriptLine } from './scriptSetup'

/** A piece of code with a button that copies it. */
function Snippet({ name, text }: { name: string; text: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      () => setCopied(false), // the text can still be selected by hand
    )
  }
  return (
    <div className={styles.copyable}>
      <code>{text}</code>
      <button type="button" aria-label={`Copy ${name}`} onClick={copy}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}

/** How to add the hand controls to a client's website. */
export function ScriptGuide() {
  const app = window.location.origin
  return (
    <div className={styles.detail}>
      <div className={styles.intro}>
        <h2>Add hand controls to a website</h2>
        <p>
          Without this, hands can move and resize the website window in {BRAND_NAME}, but cannot
          click or scroll the website itself. Someone who can edit the website does these steps.
        </p>
      </div>

      <ol className={styles.steps}>
        <li>
          <h3>Copy this line</h3>
          <Snippet name="the script line" text={scriptLine(app)} />
        </li>
        <li>
          <h3>Paste it into every page</h3>
          <p>
            Put it just before <code>&lt;/body&gt;</code>, usually in the layout or footer that all
            pages share. Keep the line as it is: adding <code>type="module"</code>, for example,
            stops it working.
          </p>
          <details>
            <summary>Astro</summary>
            <p>Use this line instead:</p>
            <Snippet name="the Astro line" text={astroLine(app)} />
          </details>
          <details>
            <summary>Next.js</summary>
            <p>Add this in the layout that wraps every page:</p>
            <Snippet name="the Next.js code" text={nextLines(app)} />
          </details>
          <details>
            <summary>WordPress and other site builders</summary>
            <p>
              Look for a setting that adds code to the footer of every page. In WordPress, a
              header and footer code plugin or the theme can do it. Some builders only allow this
              on paid plans, or do not allow their websites to be shown in other apps.
            </p>
          </details>
        </li>
        <li>
          <h3>Let the app show the website</h3>
          <p>
            Skip this unless the test says the website refuses. The website must then stop sending{' '}
            <code>X-Frame-Options</code> and send this header:
          </p>
          <Snippet name="the header" text={frameHeader(app)} />
          <p>
            If it already has a Content-Security-Policy, add the address to that one. If the policy
            limits scripts, allow the address under <code>script-src</code> too.
          </p>
        </li>
        <li>
          <h3>Publish the website</h3>
        </li>
        <li>
          <h3>Test it</h3>
          <p>
            Choose the client here and press <strong>Test website</strong>. It should say the
            website can be shown and the hand controls are connected. Then open the client’s link
            on an Android phone: “Hand controls on” appears under the website.
          </p>
        </li>
      </ol>

      <p className={styles.limits}>
        The script does nothing outside {BRAND_NAME}. It cannot type into fields, open other
        websites in new tabs or start downloads, and signing in may not work inside the app.
      </p>
    </div>
  )
}
