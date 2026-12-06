/*
 * SDE View hand controls.
 *
 * Add this to a website so that visitors can point at it, click it, scroll it and go
 * back a page by hand while it is shown inside the SDE View app. It does nothing
 * anywhere else.
 * Load it from the app's own address:
 *
 *   <script src="https://your-ar-app.example/ar-bridge.js"></script>
 *
 * It then obeys only that app. A copy served from your own website instead must name
 * the app: data-app-origin="https://your-ar-app.example" (several addresses can be
 * separated by commas). The same attribute overrides the app's address.
 */
;(() => {
  const script = document.currentScript
  const named = script?.getAttribute('data-app-origin')
  const allowed = (named ?? (script?.src ? new URL(script.src).origin : ''))
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)
  // Only for a page shown inside another one, and only for a listed app.
  if (window.parent === window || allowed.length === 0) return

  const CONTROLS =
    'a[href], button, input, select, textarea, label, summary, [onclick], ' +
    '[role="button"], [role="link"], [role="tab"], [role="menuitem"]'

  let hovered = null
  let ring = null
  // Parts of a pixel not yet scrolled.
  let carry = 0

  /** The element at a point, looking inside open shadow roots too. */
  function elementAt(x, y) {
    let element = document.elementFromPoint(x, y)
    while (element?.shadowRoot) {
      const inner = element.shadowRoot.elementFromPoint(x, y)
      if (!inner || inner === element) break
      element = inner
    }
    return element
  }

  function send(element, type, x, y, buttons = 0) {
    const Kind = type.startsWith('pointer') ? PointerEvent : MouseEvent
    return element.dispatchEvent(
      new Kind(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: window,
        clientX: x,
        clientY: y,
        button: 0,
        buttons,
        pointerType: 'mouse',
        isPrimary: true,
      }),
    )
  }

  /** Draws a ring around the control being pointed at, without restyling it. */
  function outline(control) {
    if (!control) {
      if (ring) ring.style.display = 'none'
      return
    }
    if (!ring) {
      ring = document.createElement('div')
      ring.setAttribute('aria-hidden', 'true')
      ring.style.cssText =
        'position:fixed;z-index:2147483647;pointer-events:none;box-sizing:border-box;' +
        'border:3px solid #a463f0;border-radius:8px;box-shadow:0 0 0 2px rgba(0,0,0,.45)'
    }
    if (!ring.isConnected) document.documentElement.append(ring)
    const box = control.getBoundingClientRect()
    Object.assign(ring.style, {
      display: 'block',
      left: `${box.left - 4}px`,
      top: `${box.top - 4}px`,
      width: `${box.width + 8}px`,
      height: `${box.height + 8}px`,
    })
  }

  function hover(element, x, y) {
    if (element !== hovered) {
      if (hovered) {
        send(hovered, 'pointerout', x, y)
        send(hovered, 'mouseout', x, y)
      }
      if (element) {
        send(element, 'pointerover', x, y)
        send(element, 'mouseover', x, y)
      }
      hovered = element
    }
    if (element) {
      send(element, 'pointermove', x, y)
      send(element, 'mousemove', x, y)
    }
    const control = element?.closest(CONTROLS)
    outline(control && !control.matches(':disabled') ? control : null)
  }

  function click(element, x, y) {
    const control = element.closest(CONTROLS)
    if (control?.matches(':disabled')) return
    send(element, 'pointerdown', x, y, 1)
    send(element, 'mousedown', x, y, 1)
    control?.focus?.({ preventScroll: true })
    send(element, 'pointerup', x, y)
    send(element, 'mouseup', x, y)

    // Browsers block a script from opening a new tab, so a link of this website that
    // asks for one is followed here instead. Other websites' new-tab links need touch.
    const link = element.closest('a[href]')
    if (link?.target === '_blank') {
      if (link.origin === location.origin) location.assign(link.href)
      return
    }
    send(element, 'click', x, y)
  }

  function canScroll(element, distance) {
    if (element.scrollHeight <= element.clientHeight) return false
    if (!/auto|scroll/.test(getComputedStyle(element).overflowY)) return false
    return distance < 0
      ? element.scrollTop > 0
      : element.scrollTop + element.clientHeight < element.scrollHeight - 1
  }

  function scroll(x, y, distance) {
    const start = elementAt(x, y) ?? document.documentElement
    // Code editors, maps and the like scroll themselves when they see a wheel.
    const wheel = new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: x,
      clientY: y,
      deltaY: distance,
    })
    if (!start.dispatchEvent(wheel)) return

    carry += distance
    const whole = Math.trunc(carry)
    if (whole === 0) return
    carry -= whole

    let element = start
    while (element && element !== document.body && element !== document.documentElement) {
      if (canScroll(element, whole)) {
        element.scrollBy({ top: whole, behavior: 'instant' })
        return
      }
      element = element.parentElement ?? element.getRootNode().host
    }
    window.scrollBy({ top: whole, behavior: 'instant' })
  }

  const fraction = (value) => typeof value === 'number' && value >= 0 && value <= 1

  window.addEventListener('message', (event) => {
    // Anyone can send messages: only the app that shows this page may control it.
    if (event.source !== window.parent || !allowed.includes(event.origin)) return
    const message = event.data
    if (message?.source !== 'ar-web') return

    if (message.type === 'hello') {
      window.parent.postMessage({ source: 'ar-web-site', type: 'ready' }, event.origin)
      return
    }
    if (message.type === 'leave') {
      hover(null, 0, 0)
      return
    }
    if (message.type === 'back') {
      // Only this page's own history. A plain history.back() from the first page of a
      // frame would take the whole app back instead, so without the Navigation API
      // (Chrome has it) nothing happens.
      if (window.navigation?.canGoBack) window.navigation.back()
      return
    }
    // Positions arrive as shares of this frame's width and height.
    if (!fraction(message.u) || !fraction(message.v)) return
    const x = Math.min(message.u * window.innerWidth, window.innerWidth - 1)
    const y = Math.min(message.v * window.innerHeight, window.innerHeight - 1)

    if (message.type === 'point') {
      const element = elementAt(x, y)
      hover(element, x, y)
      if (message.click === true && element) click(element, x, y)
    } else if (message.type === 'scroll' && Number.isFinite(message.dy)) {
      outline(null)
      scroll(x, y, message.dy * window.innerHeight)
    }
  })
})()
