/**
 * Every tunable threshold and feature flag lives here.
 * Logic files must import from this module instead of hardcoding numbers.
 */

// ── Brand and contact ──────────────────────────────────────────────────────
export const BRAND_NAME = 'SDE View'
export const BRAND_LOGO_URL = '/sde-mark.png'
export const ADMIN_TITLE = `${BRAND_NAME} Admin`
/** The badge shown in a corner of the AR and camera views… */
export const WATERMARK_TEXT = BRAND_NAME
/** …and the one on a client's link. */
export const CLIENT_WATERMARK_TEXT = `Powered by ${BRAND_NAME}`
/** The client whose link the front page's “Try it” opens. Add it in the admin panel. */
export const EXAMPLE_CODE = 'sde-code'

// ── Clients' pages ─────────────────────────────────────────────────────────
/** The usual button and highlight colour, as in `index.css`. */
export const DEFAULT_ACCENT = '#6d1fc4'
/** How dark a QR code is kept against its white ground, so that cameras can read it. */
export const QR_LEAST_CONTRAST = 4.5
/** How much of a QR code's width a logo in its middle takes, with its white edge. */
export const QR_LOGO_SHARE = 0.22
/** The website window's size when it first appears, as a share of the usual one. */
export const WINDOW_START_SIZES = { small: 0.75, medium: 1, large: 1.15 }
/** What lies behind the camera screens' controls, for keeping colours readable on it. */
export const AR_CONTROL_BACKGROUND = '#08090c'
/** The page behind everything, for each theme. */
export const PAGE_COLOURS = { dark: '#08090c', light: '#f7f6f2' }

// ── Front page and search engines ──────────────────────────────────────────
/** The app's public address. `index.html`, `robots.txt` and the sitemap repeat it. */
export const SITE_ORIGIN = 'https://ar.sdeview.workers.dev'
/** The same as the title and description in `index.html`. */
export const HOME_TITLE = `${BRAND_NAME} | Show your website in augmented reality`
export const HOME_DESCRIPTION =
  'SDE View shows your website in augmented reality. Visitors scan a QR code with an Android phone and move it by hand. No app to install.'
/** The front page's 3D window: how small and large, and how far it turns (radians). */
export const HOME_DEMO_MIN_SIZE = 0.6
export const HOME_DEMO_MAX_SIZE = 1.15
export const HOME_DEMO_MAX_TURN = 0.55
/** Where the “Contact us” buttons send their message. Every visitor can read it. */
export const CONTACT_EMAIL: string = 'sakshamagarwal0507@gmail.com'
export const CONTACT_SUBJECT = `${BRAND_NAME} for my website`

// ── URL query flags (enabled with `?name=1`) ───────────────────────────────
export const QUERY_FLAG_DEBUG = 'debug'
export const QUERY_FLAG_BYPASS_DEVICE_CHECK = 'bypassDeviceCheck'
/** `?qr=1`: without AR, holds the website above the experience's QR code. Being tried. */
export const QUERY_FLAG_QR_ANCHOR = 'qr'
/** In development only: `?site=<address>` shows another website, for testing. */
export const QUERY_PARAM_SITE = 'site'

// ── Websites shown in a frame ──────────────────────────────────────────────
/** Longer addresses would not fit in a scannable QR code. */
export const MAX_SITE_ADDRESS_LENGTH = 1000
/** How often a website is asked whether it includes the hand control script… */
export const SITE_HELLO_INTERVAL_MS = 1000
/** …and how long without an answer before its hand controls count as gone. */
export const SITE_LOST_AFTER_MS = 3500
/** The admin panel's test of a website: how often it asks, and when it gives up. */
export const SITE_TEST_GREET_MS = 400
export const SITE_TEST_TIMEOUT_MS = 10_000
/** Side of a downloaded QR code picture, in pixels. */
export const QR_DOWNLOAD_SIDE_PX = 1024

// ── QR code ────────────────────────────────────────────────────────────────
/** Blank margin around the code, in modules. The QR standard asks for 4. */
export const QR_QUIET_ZONE_MODULES = 4

// ── Camera ─────────────────────────────────────────────────────────────────
export const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: {
    facingMode: { ideal: 'environment' },
    width: { ideal: 1280 },
    height: { ideal: 720 },
    // Faster cameras only add heat: tracking and display need no more than this.
    frameRate: { ideal: 30 },
  },
}

// ── Hand in front of the website ───────────────────────────────────────────
/**
 * `model`: a 3D hand drawn over the real one. `cutout`: an opening in the website that
 * shows the real hand (also used if the model cannot load). `off`: neither.
 */
export const HAND_DISPLAY = 'model' as 'model' | 'cutout' | 'off'

// ── 3D hand model (frosted glass) ──────────────────────────────────────────
export const HAND_MODEL_URLS = {
  left: '/models/hands/left.glb',
  right: '/models/hands/right.glb',
} as const
/** Colour of the glass, and of its brighter rim where the surface turns away. */
export const VIRTUAL_HAND_COLOR = '#dbe7ff'
export const VIRTUAL_HAND_EDGE_COLOR = '#85adff'
/** 0 is mirror-like, 1 completely matte. */
export const VIRTUAL_HAND_ROUGHNESS = 0.28
/** How solid the hand is facing the viewer, and at its rim: 0 invisible, 1 opaque. */
export const VIRTUAL_HAND_CENTER_OPACITY = 0.34
export const VIRTUAL_HAND_EDGE_OPACITY = 0.96
/** Higher gives a thinner rim. */
export const VIRTUAL_HAND_EDGE_SHARPNESS = 1.5
/** The wrist fades in between these distances toward the fingers, in palm lengths. */
export const VIRTUAL_HAND_FADE_FROM = 0
export const VIRTUAL_HAND_FADE_TO = 0.42
/** Multiplies the model's thickness: raise it if the real hand shows around the edges. */
export const VIRTUAL_HAND_THICKNESS = 1.05
/** Weight of the newest hand size measurement; lower is steadier. */
export const VIRTUAL_HAND_SCALE_SMOOTHING = 0.25
/** Caps the 3D hand's drawing resolution, to spare the phone's graphics chip. */
export const VIRTUAL_HAND_MAX_PIXEL_RATIO = 1.5
/** Left and right must disagree this many results in a row before the model swaps. */
export const HAND_SIDE_SWITCH_RESULTS = 4

// ── Cutout ─────────────────────────────────────────────────────────────────
/*
 * Shape of the opening, as fractions of the palm length on screen. Raise the widths
 * if the website covers the edges of the hand; lower them if a gap shows around it.
 */
/** Thumb, index, middle, ring and little finger. */
export const OCCLUSION_FINGER_WIDTHS = [0.32, 0.26, 0.26, 0.25, 0.23] as const
export const OCCLUSION_PALM_EDGE_WIDTH = 0.34
export const OCCLUSION_FOREARM_WIDTH = 0.8
export const OCCLUSION_FOREARM_LENGTH = 1.6
/** Width of the half-transparent rim that softens the edge, in screen pixels. */
export const OCCLUSION_FEATHER_PX = 3

/*
 * Tracking results are already old when they arrive, so a moving hand (3D model or
 * cutout) is carried forward at its recent speed. Speeds are in palm lengths per second.
 */
/** How much of the estimated movement is applied. 0 turns prediction off. */
export const OCCLUSION_PREDICTION = 1
/** Never predict further ahead than this. */
export const OCCLUSION_MAX_PREDICTION_MS = 150
/** Below this speed the hand counts as still: smoothed, and not predicted… */
export const OCCLUSION_STILL_SPEED = 0.5
/** …and from this speed on it is predicted fully, in between partly. */
export const OCCLUSION_MOVING_SPEED = 1.5
/** Weight of the newest speed measurement while speeding up; slowing applies at once. */
export const OCCLUSION_VELOCITY_WEIGHT = 0.6
/** Results further apart than this say nothing about the current speed. */
export const OCCLUSION_STALE_MS = 300
/** Largest predicted shift, in palm lengths: limits overshoot after a bad estimate. */
export const OCCLUSION_MAX_SHIFT_PALMS = 0.8
/** Redraw cap for the shown hand. The camera delivers no more pictures than this. */
export const OCCLUSION_MAX_REDRAW_FPS = 30

// ── AR surface anchoring (WebXR) ───────────────────────────────────────────
/** Resolution of the AR drawing layer: it only holds the aiming ring. */
export const AR_FRAMEBUFFER_SCALE = 0.6
/** On placement the website is sized to fit this share of the screen width… */
export const AR_SURFACE_SCREEN_WIDTH_FRACTION = 0.8
/** …and this share of the screen height, seen from where the user stands… */
export const AR_SURFACE_SCREEN_HEIGHT_FRACTION = 0.6
/** …within these physical limits (meters). */
export const AR_SURFACE_MIN_WIDTH_M = 0.22
export const AR_SURFACE_MAX_WIDTH_M = 0.6
/**
 * Aim below the screen center (downward slope of the aiming ray), so the website,
 * which stands above the aimed-at spot, appears in view once placed.
 */
export const AR_AIM_SLOPE = 0.25
/** Space between the real surface and the bottom of the website. */
export const AR_SURFACE_GAP_M = 0.04
/** The website leans back toward the camera by at most this much. */
export const AR_SURFACE_MAX_TILT_DEG = 35
/** Taps and pinches are ignored this long after a spot is first found. */
export const AR_PLACE_ARM_MS = 700
export const AR_RETICLE_RADIUS_M = 0.07
export const AR_RETICLE_COLOR = '#a463f0'

// ── Website window: desktop view, moving, resizing and depth ───────────────
/** Width a website is given in desktop view, then scaled to fit the window. */
export const DESKTOP_PAGE_WIDTH_PX = 1280
/** Limits of the window's size, relative to its starting size. */
export const WINDOW_MIN_SIZE = 0.5
export const WINDOW_MAX_SIZE = 3
/** Limits of its distance in the screen view: 2 looks half as large. */
export const WINDOW_MIN_DISTANCE = 0.5
export const WINDOW_MAX_DISTANCE = 2.5
/** Distance of the grab bar's center below the window. Matches WebsiteSurface.module.css. */
export const WINDOW_BAR_OFFSET_PX = 24
/** The grab bar is always kept this far inside the screen, so it can be reached. */
export const WINDOW_BAR_MARGIN_X_PX = 48
export const WINDOW_BAR_MARGIN_TOP_PX = 90
export const WINDOW_BAR_MARGIN_BOTTOM_PX = 28
/**
 * Pushing the pinching hand away or pulling it in changes the window's depth. A hand
 * that looks half as large moves the window 2 to this power times farther away.
 */
export const WINDOW_DEPTH_SENSITIVITY = 1.6
/** Changes of apparent hand size smaller than this share are ignored. */
export const WINDOW_DEPTH_DEADZONE = 0.06
/** Weight of the newest hand size: lower is steadier but slower. */
export const WINDOW_DEPTH_SMOOTHING = 0.4

/** In AR, a desktop window is sized to fit these shares of the screen when placed… */
export const AR_DESKTOP_SCREEN_WIDTH_FRACTION = 0.86
export const AR_DESKTOP_SCREEN_HEIGHT_FRACTION = 0.66
/** …up to this width, and it can then be resized and moved within these limits. */
export const AR_DESKTOP_MAX_WIDTH_M = 1.4
export const AR_WINDOW_MIN_WIDTH_M = 0.15
export const AR_WINDOW_MAX_WIDTH_M = 4
export const AR_WINDOW_MIN_DISTANCE_M = 0.25
export const AR_WINDOW_MAX_DISTANCE_M = 5

// ── Holding the window above a QR code (without AR) ────────────────────────
/** Longer side of the camera pictures searched for codes: small codes need detail. */
export const QR_SCAN_INPUT_MAX_SIDE = 1280
/** Rest between one search and the next, which also spares the battery. */
export const QR_SCAN_INTERVAL_MS = 70
/** The code counts as lost when unseen this long. */
export const QR_LOST_AFTER_MS = 900
/** The window's width, in widths of the code on screen… */
export const QR_WINDOW_PER_CODE = 4.5
/** …and the space under it, above the code, in the same measure. */
export const QR_WINDOW_GAP = 0.35
/** Limits of the window's drawn size, as a share of its own. */
export const QR_WINDOW_MIN_SCALE = 0.25
export const QR_WINDOW_MAX_SCALE = 3
/** As it follows the code, the window is no wider than this share of the screen… */
export const QR_WINDOW_MAX_SCREEN_SHARE = 0.96
/** …and its top stays this far down it: below the badge, with room for the view button. */
export const QR_WINDOW_TOP_PX = 108
/** How quickly the window follows the code: higher is steadier but slower. */
export const QR_ANCHOR_SMOOTHING_MS = 110

// ── Animation ──────────────────────────────────────────────────────────────
/** Animations advance at least this often, even if animation frames pause. */
export const ANIMATION_FALLBACK_MS = 50

// ── Debug HUD ──────────────────────────────────────────────────────────────
/** How often the render FPS readout is recalculated. */
export const FPS_SAMPLE_INTERVAL_MS = 500
/** Longer window for the slower inference rate, to keep the readout steady. */
export const HT_FPS_SAMPLE_INTERVAL_MS = 1000
/** Refresh rate of the gesture, pinch and cursor readouts. */
export const HUD_POINTER_REFRESH_MS = 100

// ── Hand tracking ──────────────────────────────────────────────────────────
/** Served from public/. The runtime is copied there after `npm install`. */
export const HAND_MODEL_URL = '/models/hand_landmarker.task'
export const HAND_WASM_BASE_URL = '/models/wasm'
/** Inference backends, tried in order. */
export const HAND_TRACKING_DELEGATES = ['GPU', 'CPU'] as const
export const HAND_TRACKING_MAX_HANDS = 1
export const HAND_MIN_DETECTION_CONFIDENCE = 0.5
export const HAND_MIN_PRESENCE_CONFIDENCE = 0.5
export const HAND_MIN_TRACKING_CONFIDENCE = 0.5
/** Inference rate cap, decoupled from the render loop. */
export const HAND_TRACKING_TARGET_FPS = 24
/** Searching for a hand is costly, so the rate drops after this long without one… */
export const HAND_IDLE_AFTER_MS = 1500
/** …to this, which saves battery and heat. The first hand is found up to 100 ms later. */
export const HAND_IDLE_TRACKING_FPS = 10
/** Longer side of the camera images handed to hand tracking. Smaller is faster. */
export const HAND_INPUT_MAX_SIDE = 640
/** Gap always left between inferences so the UI gets main-thread time. */
export const HAND_TRACKING_MIN_IDLE_MS = 10
/** Failed inferences in a row before tracking is reported as broken. */
export const HAND_TRACKING_MAX_CONSECUTIVE_ERRORS = 5
/** If the tracking worker is not ready by then, tracking runs on the page instead. */
export const HAND_DETECTOR_START_TIMEOUT_MS = 30_000
/** Exponential moving average factor: 1 = raw landmarks, lower = smoother. */
export const HAND_SMOOTHING_ALPHA = 0.65

// ── Hand skeleton overlay (sizes in on-screen CSS pixels) ──────────────────
export const SKELETON_LINE_WIDTH_PX = 3
export const SKELETON_JOINT_RADIUS_PX = 4
export const SKELETON_TIP_RADIUS_PX = 9
export const SKELETON_BONE_COLOR = 'rgba(255, 255, 255, 0.85)'
export const SKELETON_JOINT_COLOR = '#5eead4'
export const SKELETON_INDEX_TIP_COLOR = '#facc15'
export const SKELETON_THUMB_TIP_COLOR = '#f472b6'

// ── Extra hand signs (only where the administrator turned them on) ─────────
/** How long a sign must be held for its effect… */
export const SIGN_HOLD_MS = 900
/** …with the ring that fills meanwhile appearing after this. */
export const SIGN_RING_AFTER_MS = 200
/** A sign lost for less than this is still being held. */
export const SIGN_GRACE_MS = 250
/** After an effect, the next hold starts no sooner than this. */
export const SIGN_COOLDOWN_MS = 2800
/** And after pinch and pull ends: opening the hands then is not showing a sign. */
export const SIGN_REST_AFTER_PULL_MS = 1500
/** A fist is held longer than other signs, so that closing the hand after a drag is not one. */
export const SIGN_FIST_HOLD_MS = 1350
/**
 * A swipe: a flat hand rests this long…
 */
export const SWIPE_REST_MS = 200
/** …moving less than this share of the screen's width meanwhile… */
export const SWIPE_CALM_SHARE = 0.06
/** …then goes this share of the width to the right… */
export const SWIPE_DISTANCE_SHARE = 0.28
/** …within this long of leaving its rest… */
export const SWIPE_MAX_MS = 700
/** …still moving, by this share of the width in the last `SWIPE_FAST_MS`… */
export const SWIPE_FAST_SHARE = 0.08
export const SWIPE_FAST_MS = 150
/** …and rising or falling by no more than this much for each of sideways. */
export const SWIPE_SIDEWAYS = 0.6
/** After a swipe the next does not count for this long. */
export const SWIPE_COOLDOWN_MS = 1000
/** A hand with thumb and index tips closer than this, in palm lengths, is pinching, not flat. */
export const SIGN_FLAT_PINCH_APART = 0.6
/** How long the window takes to glide back to where it began. */
export const WINDOW_HOME_MS = 700
/* Finger shapes. "Reach" is the wrist-to-tip distance over wrist-to-middle-joint;
 * "straight" is knuckle-to-tip distance over the finger's own length. */
export const SIGN_FINGER_OUT_REACH = 1.08
export const SIGN_FINGER_OUT_STRAIGHT = 0.88
export const SIGN_FINGER_FOLDED_REACH = 0.95
export const SIGN_FINGER_FOLDED_STRAIGHT = 0.8
/** The thumb is out when its tip is this far from the index knuckle, in palm lengths. */
export const SIGN_THUMB_OUT = 0.65
/** A thumbs-up's thumb stands at least this upright: 1 is straight up. */
export const SIGN_THUMB_UPRIGHT = 0.7
/** Fingertips this far apart, on average and in palm lengths, count as spread. */
export const SIGN_PALMS_SPREAD = 0.36
/** How far a half heart's index finger curves from base to tip. */
export const SIGN_HALF_HEART_BEND_DEG = 45
/** How close the fingertips of a two-hand heart come, in palm lengths… */
export const SIGN_HEART_TIPS_APART = 0.5
/** …and those of palms pressed together. */
export const SIGN_TOGETHER_APART = 0.65
/** Pinch and pull starts only with the pinches at least this far apart… */
export const PINCH_PULL_MIN_APART_PX = 60
/** …and the window follows with this weight on each new measurement. */
export const PINCH_PULL_SMOOTHING = 0.5
/** Seconds an effect plays, and the most pixels per screen pixel it is drawn with. */
export const EFFECT_SECONDS = 3.2
export const EFFECT_MAX_PIXEL_RATIO = 1.5

// ── Virtual cursor ─────────────────────────────────────────────────────────
/** The cursor ignores fingertip movement smaller than this, so it holds still. */
export const CURSOR_DEADZONE_PX = 4
/**
 * Movement away from the screen center is multiplied by this, so the corners are
 * reachable while the whole hand stays in view. 1 keeps the cursor on the fingertip.
 */
export const CURSOR_SENSITIVITY = 1.25
/** Glide time between tracking updates: about one inference interval. */
export const CURSOR_GLIDE_MS = 45

// ── Gestures ───────────────────────────────────────────────────────────────
/** A hand that drops out for less than this is treated as still there. */
export const HAND_LOST_GRACE_MS = 150
/**
 * Pinch distances are measured relative to palm size (wrist to middle knuckle),
 * then expressed as if the palm spanned this fraction of the frame height. So the
 * thresholds below work at any distance from the camera: 0.045 means the thumb and
 * index tips are 0.045 / 0.2 = 22.5% of a palm length apart.
 */
export const PINCH_REFERENCE_PALM_SIZE = 0.2
/** Thumb-tip to index-tip distance that starts a pinch. */
export const PINCH_THRESHOLD_NORM = 0.045
/** Distance that ends a pinch. Larger than the start threshold (hysteresis). */
export const PINCH_RELEASE_THRESHOLD_NORM = 0.065
/** Shortest time between two pinch clicks. */
export const PINCH_DEBOUNCE_MS = 350
/** A pinch kept closed this long is reported as PINCH_HOLD. */
export const PINCH_HOLD_AFTER_MS = 300
/** Weight of estimated depth in distances: it is noisier than x and y. 0 = 2D. */
export const PINCH_DEPTH_WEIGHT = 0.5
/**
 * Closing a pinch drags the index tip, so the click goes where the cursor was when
 * the fingers started closing, and the cursor stays there until release. This is
 * how far back that moment is searched for.
 */
export const PINCH_AIM_WINDOW_MS = 600
/** Change in pinch distance between frames that counts as closing, not noise. */
export const PINCH_AIM_NOISE_NORM = 0.004
/** A finger counts as extended when its tip is this much farther from the wrist than its middle joint. */
export const FINGER_EXTENDED_RATIO = 1.1
/** Index and middle fingers must be held up this long before scrolling starts. */
export const TWO_FINGER_ENGAGE_MS = 120
/** Scrolling ends once the pose has been gone this long, so flicker is ignored. */
export const TWO_FINGER_RELEASE_MS = 150

// ── Two-finger scrolling ───────────────────────────────────────────────────
/** Pixels scrolled per pixel of hand movement on screen. */
export const SCROLL_SENSITIVITY = 2
/** Hand movement smaller than this does not scroll. */
export const SCROLL_DEADZONE_PX = 3
/** Time constant for easing between tracking updates; 0 jumps immediately. */
export const SCROLL_SMOOTHING_MS = 60
