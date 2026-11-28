/** What a client's website needs so that this app can show and control it. */

/** The line a website needs for hand controls. */
export const scriptLine = (app: string) => `<script src="${app}/ar-bridge.js"></script>`

/** The same in Astro, which would otherwise rebuild the script and stop it working. */
export const astroLine = (app: string) => `<script is:inline src="${app}/ar-bridge.js"></script>`

export const nextLines = (app: string) =>
  `import Script from 'next/script'\n\n<Script src="${app}/ar-bridge.js" />`

/** The response header a website that refuses to be framed needs instead. */
export const frameHeader = (app: string) =>
  `Content-Security-Policy: frame-ancestors 'self' ${app}`
