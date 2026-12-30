import { format } from "util"
import mockAsyncStorage from "@react-native-async-storage/async-storage/jest/async-storage-mock"
// @ts-expect-error still needed: type mismatch
import mockClipboard from "@react-native-clipboard/clipboard/jest/clipboard-mock.js"
// @ts-expect-error still needed: type mismatch
import mockRNCNetInfo from "@react-native-community/netinfo/jest/netinfo-mock.js"
// @ts-expect-error still needed: type mismatch
import mockStripe from "@stripe/stripe-react-native/jest/mock.js"
import { ArtsyNativeModule } from "app/NativeModules/ArtsyNativeModule"
import { LegacyNativeModules } from "app/NativeModules/LegacyNativeModules"
import { ScreenDimensionsWithSafeAreas } from "app/utils/hooks"
import { mockPostEventToProviders, mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { mockFetchNotificationPermissions } from "app/utils/tests/mockFetchNotificationPermissions"
import { mockNavigate, mockReplace, mockSetParams } from "app/utils/tests/navigationMocks"
import chalk from "chalk"
import * as matchers from "jest-extended"
import { NativeModules } from "react-native"
import "react-native-gesture-handler/jestSetup"
// @ts-expect-error still needed: type mismatch
import mockKeyboardController from "react-native-keyboard-controller/jest"
import mockSafeAreaContext from "react-native-safe-area-context/jest/mock"
import track, { useTracking } from "react-tracking"

// 👇 needed after upgrading to reanimated 3 otherwise tests break
require("setimmediate")
/**
 * General Preparation
 */

// @ts-expect-error
global.__TEST__ = true

// jsdom doesn't provide setImmediate/clearImmediate, but RN 0.88's NativeAnimatedHelper calls
// `clearImmediate` unconditionally when starting/stopping animations. Legacy fake timers capture
// jsdom's missing value when the environment is created and restore it as `undefined` on
// `useRealTimers()`, so fall back to Node's implementation whenever the global is unset.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const nodeTimers = require("timers")
;(["setImmediate", "clearImmediate"] as const).forEach((name) => {
  let current = (global as any)[name]
  Object.defineProperty(global, name, {
    configurable: true,
    get: () => (typeof current === "function" ? current : nodeTimers[name]),
    set: (value) => {
      current = value
    },
  })
})

// RN 0.88 removed InteractionManager; app code defers work with `requestIdleCallback`
// (see app/utils/runAfterInteractions). Jest's environment doesn't provide it.
if (typeof global.requestIdleCallback !== "function") {
  global.requestIdleCallback = ((
    callback: (deadline: { didTimeout: boolean; timeRemaining: () => number }) => void
  ) =>
    setTimeout(
      () => callback({ didTimeout: false, timeRemaining: () => 50 }),
      0
    ) as unknown as number) as typeof requestIdleCallback
  global.cancelIdleCallback = ((handle: number) =>
    clearTimeout(handle as unknown as NodeJS.Timeout)) as typeof cancelIdleCallback
}
declare const process: any

expect.extend(matchers)

jest.mock("@react-native-clipboard/clipboard", () => mockClipboard)

function logToError(type: keyof typeof console, args: unknown[], constructorOpt: () => void) {
  const explanation =
    chalk.white(`Test failed due to \`console.${type}(…)\` call.\n`) +
    chalk.gray("(Disable with ALLOW_CONSOLE_LOGS=true env variable.)\n\n")
  if (args[0] instanceof Error) {
    const msg = explanation + chalk.red(args[0].message)
    const err = new Error(msg)
    err.stack = args[0].stack?.replace(`Error: ${args[0].message}`, msg)
    return err
  } else if (
    // Because we use react-dom in tests to render react-native components, a few warnings are being logged that we do
    // not care for, so ignore these.
    typeof args[0] === "string" &&
    !args[0].includes("is using incorrect casing") &&
    !args[0].includes("is unrecognized in this browser") &&
    // @ts-expect-error This kind of expression is always truthy.
    ![args[0].includes("React does not recognize the `testID` prop on a DOM element.")]
  ) {
    const err = new Error(explanation + chalk.red(format(args[0], ...args.slice(1))))
    ;(Error as any).captureStackTrace(err, constructorOpt)
    return err
  }
  return null
}

if (process.env.ALLOW_CONSOLE_LOGS !== "true") {
  const originalLoggers = {
    error: console.error,
    warn: console.warn,
  }

  beforeEach((done) => {
    mockTrackEvent.mockClear()
    mockPostEventToProviders.mockClear()
    const types: Array<"error" | "warn"> = ["error", "warn"]
    types.forEach((type) => {
      // Don't spy on loggers that have been modified by the current test.
      if (console[type] === originalLoggers[type]) {
        const handler = (...args: unknown[]) => {
          const error = logToError(type, args, handler)
          if (error) {
            done(error)
          }
        }
        jest.spyOn(console, type).mockImplementation(handler)
      }
    })
    done() // it is important to call this here or every test will timeout
  })
}

/**
 * External deps mocks
 */
jest.mock("@react-native-async-storage/async-storage", () => mockAsyncStorage)

jest.mock("react-native-enriched-markdown", () => require("react-native-enriched-markdown/jest"))

jest.mock("@react-native-community/netinfo", () => mockRNCNetInfo)

jest.mock("react-native-safe-area-context", () => mockSafeAreaContext)

jest.mock("react-native-permissions", () => ({
  requestNotifications: jest.fn(),
}))

require("jest-fetch-mock").enableMocks()

jest.mock("react-tracking")
;(track as jest.Mock).mockImplementation(() => (x: any) => x)
;(useTracking as jest.Mock).mockImplementation(() => ({
  // Mock the Track component that's used in Providers.tsx
  Track: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  // Keep the existing trackEvent mock for other components
  trackEvent: mockTrackEvent,
}))

jest.mock("@stripe/stripe-react-native", () => mockStripe)

jest.mock("sift-react-native", () => ({
  unsetUserId: jest.fn(),
  setUserId: jest.fn(),
  upload: jest.fn(),
  setPageName: jest.fn(),
}))

// Mock this separately so react-tracking can be unmocked in tests but not result in the `window` global being accessed.
jest.mock("react-tracking/build/dispatchTrackingEvent")

jest.mock("expo-updates", () => {
  return {
    fetchUpdateAsync: jest.fn(),
    checkForUpdateAsync: jest.fn(),
    reloadAsync: jest.fn(),
    setUpdateRequestHeadersOverride: jest.fn(),
    UpdateCheckResultNotAvailableReason: {
      NO_UPDATE_AVAILABLE_ON_SERVER: "noUpdateAvailableOnServer",
      UPDATE_REJECTED_BY_SELECTION_POLICY: "updateRejectedBySelectionPolicy",
    },
    useUpdates: jest.fn(() => ({ isDownloading: false, downloadProgress: 0 })),
    isEnabled: true,
    isEmbeddedLaunch: false,
    channel: "channel",
    runtimeVersion: "runtimeVersion",
    updateId: "updateId",
    manifest: {
      sdkVersion: "sdkVersion",
      version: "version",
      id: "id",
      releaseChannel: "releaseChannel",
    },
  }
})

jest.mock("@react-navigation/native", () => {
  const { useEffect } = require("react")
  const actualNav = jest.requireActual("@react-navigation/native")
  return {
    ...actualNav,
    useFocusEffect: useEffect,
    useIsFocused: () => jest.fn(),
    useNavigation: () => ({
      navigate: mockNavigate,
      replace: mockReplace,
      setParams: mockSetParams,
      dispatch: jest.fn(),
      addListener: jest.fn(),
      setOptions: jest.fn(),
      getParent: jest.fn(),
    }),
    useScrollToTop: jest.fn(),
  }
})

jest.mock("react-native-webview", () => {
  const React = require("react")
  const { View } = require("react-native")

  const MockWebView = React.forwardRef((props: any, ref: any) => {
    return <View ref={ref} {...props} />
  })

  return {
    __esModule: true,
    default: MockWebView,
    WebView: MockWebView,
  }
})

jest.mock("react-native-linear-gradient", () => {
  const React = require("react")
  const { View } = require("react-native")
  return React.forwardRef((props: any, ref: any) => <View {...props} ref={ref} />)
})

jest.mock("react-native-share", () => ({
  open: jest.fn(),
}))

jest.mock("react-native-device-info", () => ({
  getBuildNumber: () => "some-build-number",
  getSystemName: () => "some-system-name",
  getSystemVersion: () => "some-system-version",
  getUserAgent: () => Promise.resolve("some-user-agent"),
  getVersion: jest.fn(),
  getModel: () => "testDevice",
  getUserAgentSync: jest.fn(),
  getDeviceType: jest.fn(),
  hasNotch: jest.fn(),
  isTablet: jest.fn(),
}))

jest.mock("react-native-blob-util", () => ({
  fs: {
    dirs: {
      DocumentDir: "",
      CacheDir: "/mock/cache",
    },
    exists: jest.fn().mockResolvedValue(false),
    mkdir: jest.fn().mockResolvedValue(undefined),
  },
  config: jest.fn().mockReturnValue({
    fetch: jest.fn().mockReturnValue({
      progress: jest.fn().mockReturnThis(),
      cancel: jest.fn(),
      then: jest.fn().mockResolvedValue(undefined),
    }),
  }),
}))

jest.mock("@react-native-documents/viewer", () => ({
  viewDocument: jest.fn().mockResolvedValue(null),
}))

jest.mock("@preeternal/react-native-cookie-manager", () => ({ clearAll: jest.fn() }))

jest.mock("react-native-fbsdk-next", () => ({
  LoginManager: {
    logOut: jest.fn(),
    logInWithPermissions: jest.fn(),
  },
  AccessToken: {
    getCurrentAccessToken: jest.fn(),
  },
  AuthenticationToken: {
    getAuthenticationTokenIOS: jest.fn(),
  },
  GraphRequest: jest.fn(),
  GraphRequestManager: jest.fn(() => ({
    addRequest: jest.fn(() => ({
      start: jest.fn(),
    })),
  })),
}))

jest.mock("jwt-decode", () => ({
  jwtDecode: jest.fn(),
}))

jest.mock("@react-native-google-signin/google-signin", () => ({
  GoogleSignin: {
    configure: jest.fn(),
    getTokens: jest.fn(),
    hasPlayServices: jest.fn(),
    hasPreviousSignIn: jest.fn(),
    revokeAccess: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
  },
}))

jest.mock("@invertase/react-native-apple-authentication", () => ({
  appleAuth: {
    performRequest: jest.fn(),
    Operation: {
      LOGIN: 1,
    },
    Scope: {
      EMAIL: 0,
      FULL_NAME: 1,
    },
  },
}))

jest.mock("@sentry/react-native", () => ({
  captureMessage: jest.fn(),
  captureException: jest.fn(),
  init() {},
  setUser() {},
  setTag: jest.fn(),
  setContext: jest.fn(),
  addBreadcrumb: jest.fn(),
  withScope() {},
  Severity: "info",
  ReactNavigationInstrumentation: jest.fn().mockImplementation(() => ({
    registerNavigationContainer: jest.fn(),
  })),
  wrap: jest.fn().mockImplementation((component) => component),
  withProfiler: jest.fn().mockImplementation((component) => component),
  TimeToFullDisplay: () => null,
  TimeToInitialDisplay: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  reactNavigationIntegration: jest.fn().mockImplementation(() => ({
    registerNavigationContainer: jest.fn(),
  })),
}))

jest.mock("@rnmapbox/maps", () => ({
  MapView: () => null,
  Camera: () => null,
  StyleURL: {
    Light: null,
  },
  setAccessToken: () => jest.fn(),
  StyleSheet: {},
  ShapeSource: () => null,
  SymbolLayer: () => null,
  CircleLayer: () => null,
}))

jest.mock("react-native-localize", () => ({
  getCountry: jest.fn(() => "US"),
  getLocales() {
    return [
      { countryCode: "US", languageTag: "en-US", languageCode: "en", isRTL: false },
      { countryCode: "FR", languageTag: "fr-FR", languageCode: "fr", isRTL: false },
    ]
  },
  getCurrencies() {
    return ["USD", "EUR"]
  },
  getTimeZone() {
    return "America/New_York"
  },
}))

jest.mock("react-native-reanimated", () => require("react-native-reanimated/mock"))
jest.mock("react-native-worklets", () => require("react-native-worklets/src/mock"))

jest.mock("react-native/Libraries/LayoutAnimation/LayoutAnimation", () => ({
  ...jest.requireActual("react-native/Libraries/LayoutAnimation/LayoutAnimation"),
  configureNext: jest.fn((_config, callback) => callback?.()),
  create: jest.fn(),
  easeInEaseOut: jest.fn(),
  linear: jest.fn(),
  spring: jest.fn(),
}))

jest.mock("react-native-image-crop-picker", () => ({
  openPicker: jest.fn(),
  openCamera: jest.fn(),
  cleanSingle: jest.fn(),
  clean: jest.fn(),
}))

// Returns working defaults (permission denied, no device) so components using this can render
// without crashing; tests needing other states override via jest.mocked(...).mockReturnValue(...).
jest.mock("react-native-vision-camera", () => ({
  Camera: "Camera",
  useCameraPermission: jest.fn(() => ({
    hasPermission: false,
    canRequestPermission: true,
    requestPermission: jest.fn(),
  })),
  useCameraDevice: jest.fn(() => undefined),
  usePhotoOutput: jest.fn(() => ({
    capturePhoto: jest.fn(),
    capturePhotoToFile: jest.fn(),
  })),
}))

// A working chainable default (manipulate -> crop -> renderAsync -> saveAsync) so anything
// importing this can render in tests; tests that care about crop behavior mock it directly.
jest.mock("expo-image-manipulator", () => {
  const context: any = {
    crop: jest.fn(() => context),
    resize: jest.fn(() => context),
    rotate: jest.fn(() => context),
    flip: jest.fn(() => context),
    reset: jest.fn(() => context),
    renderAsync: jest.fn(() =>
      Promise.resolve({
        width: 0,
        height: 0,
        saveAsync: jest.fn(() =>
          Promise.resolve({ uri: "file:///mock-cropped.jpg", width: 0, height: 0 })
        ),
      })
    ),
  }

  return {
    ImageManipulator: { manipulate: jest.fn(() => context) },
    SaveFormat: { JPEG: "jpeg", PNG: "png", WEBP: "webp" },
  }
})

// The recognizer is native, so tests drive it by emitting its events themselves:
// `jest.requireMock("expo-speech-recognition").__emit("result", { isFinal: false, results: [...] })`.
jest.mock("expo-speech-recognition", () => {
  const { useEffect, useRef } = require("react")
  const listeners = new Map<string, Set<(event: unknown) => void>>()
  const permission = { canAskAgain: true, expires: "never", granted: true, status: "granted" }

  return {
    __emit: (eventName: string, event: unknown = null) => {
      listeners.get(eventName)?.forEach((listener) => listener(event))
    },
    ExpoSpeechRecognitionModule: {
      abort: jest.fn(),
      getPermissionsAsync: jest.fn(() => Promise.resolve(permission)),
      getSupportedLocales: jest.fn(() => Promise.resolve({ installedLocales: [], locales: [] })),
      isRecognitionAvailable: jest.fn(() => true),
      requestPermissionsAsync: jest.fn(() => Promise.resolve(permission)),
      start: jest.fn(),
      stop: jest.fn(),
    },
    useSpeechRecognitionEvent: (eventName: string, listener: (event: unknown) => void) => {
      const listenerRef = useRef(listener)
      listenerRef.current = listener

      useEffect(() => {
        const handler = (event: unknown) => listenerRef.current(event)
        const eventListeners = listeners.get(eventName) ?? new Set()

        eventListeners.add(handler)
        listeners.set(eventName, eventListeners)

        return () => {
          eventListeners.delete(handler)
        }
      }, [eventName])
    },
  }
})

// Reports every file as already gone, so importing it (Scenes/Lens/utils/discardTempPhotos.ts) is
// a no-op in tests. Tests that care about deletion mock that module, or this one, themselves.
jest.mock("expo-file-system", () => ({
  File: jest.fn().mockImplementation(() => ({ exists: false, delete: jest.fn() })),
}))

jest.mock("react-native-keys", () => {
  interface MockConfig {
    secureFor: (key: keyof typeof secrets) => string
    secrets: {
      ARTSY_DEV_API_CLIENT_SECRET: string
      ARTSY_DEV_API_CLIENT_KEY: string
      ARTSY_PROD_API_CLIENT_SECRET: string
      ARTSY_PROD_API_CLIENT_KEY: string
      ARTSY_FACEBOOK_APP_ID: string
      SEGMENT_PRODUCTION_WRITE_KEY_IOS: string
      SEGMENT_PRODUCTION_WRITE_KEY_ANDROID: string
      SEGMENT_STAGING_WRITE_KEY_IOS: string
      SEGMENT_STAGING_WRITE_KEY_ANDROID: string
      SENTRY_DSN: string
      GOOGLE_MAPS_API_KEY: string
      MAPBOX_API_CLIENT_KEY: string
      UNLEASH_PROXY_CLIENT_KEY_PRODUCTION: string
      UNLEASH_PROXY_CLIENT_KEY_STAGING: string
      UNLEASH_PROXY_URL_PRODUCTION: string
      UNLEASH_PROXY_URL_STAGING: string
    }
  }

  const secrets = {
    ARTSY_DEV_API_CLIENT_SECRET: "artsy_api_client_secret", // pragma: allowlist secret
    ARTSY_DEV_API_CLIENT_KEY: "artsy_api_client_key", // pragma: allowlist secret
    ARTSY_PROD_API_CLIENT_SECRET: "artsy_api_client_secret", // pragma: allowlist secret
    ARTSY_PROD_API_CLIENT_KEY: "artsy_api_client_key", // pragma: allowlist secret
    ARTSY_FACEBOOK_APP_ID: "artsy_facebook_app_id", // pragma: allowlist secret
    SEGMENT_PRODUCTION_WRITE_KEY_IOS: "segment_production_write_key_ios", // pragma: allowlist secret
    SEGMENT_PRODUCTION_WRITE_KEY_ANDROID: "segment_production_write_key_android", // pragma: allowlist secret
    SEGMENT_STAGING_WRITE_KEY_IOS: "segment_staging_write_key_ios", // pragma: allowlist secret
    SEGMENT_STAGING_WRITE_KEY_ANDROID: "segment_staging_write_key_android", // pragma: allowlist secret
    SENTRY_DSN: "sentry_dsn", // pragma: allowlist secret
    GOOGLE_MAPS_API_KEY: "google_maps_api_key", // pragma: allowlist secret
    MAPBOX_API_CLIENT_KEY: "mapbox_api_client_key", // pragma: allowlist secret
    UNLEASH_PROXY_CLIENT_KEY_PRODUCTION: "unleash_proxy_client_key_production", // pragma: allowlist secret
    UNLEASH_PROXY_CLIENT_KEY_STAGING: "unleash_proxy_client_key_staging", // pragma: allowlist secret
    UNLEASH_PROXY_URL_PRODUCTION: "https://unleash_proxy_url_production", // pragma: allowlist secret
    UNLEASH_PROXY_URL_STAGING: "https://unleash_proxy_url_staging", // pragma: allowlist secret
  }

  const mockConfig: MockConfig = {
    secureFor: (key) => {
      return secrets[key]
    },
    secrets,
  }

  return mockConfig
})

jest.mock("react-native-view-shot", () => ({}))

jest.mock("@segment/analytics-react-native", () => ({
  setup: () => null,
  identify: () => null,
  reset: () => null,
  Plugin: class Plugin {},
  PluginType: { enrichment: "enrichment" },
}))

jest.mock("@segment/analytics-react-native-plugin-braze", () => ({}))

jest.mock("@braze/react-native-sdk", () => ({
  changeUser: jest.fn(),
}))

jest.mock("expo-navigation-bar", () => ({
  setStyle: jest.fn(),
  setHidden: jest.fn(),
}))

jest.mock("app/utils/hooks/useDebouncedValue", () => ({
  useDebouncedValue: ({ value }: any) => ({ debouncedValue: value }),
}))

// Same intent as the useDebouncedValue mock above: tests assert the gating logic, not
// the wall-clock delay. Tests that specifically exercise the delay unmock this.
jest.mock("app/Components/ProgressiveOnboarding/useShowDelay", () => ({
  useShowDelay: (predicate: () => boolean) => predicate(),
}))

// Host views never answer `measureInWindow` under Jest, so the real hook would hold every
// popover back. Tests that exercise the settling itself unmock this.
jest.mock("app/Components/ProgressiveOnboarding/useAnchorSettled", () => ({
  useAnchorSettled: (_anchorRef: unknown, isRequested: boolean) => isRequested,
}))

jest.mock("@notifee/react-native", () => ({
  displayNotification: jest.fn(),
  getNotificationSettings: jest.fn(),
  onForegroundEvent: jest.fn(() => jest.fn()),
  onBackgroundEvent: jest.fn(),
  getInitialNotification: jest.fn(),
  createChannel: jest.fn(),
  AuthorizationStatus: {
    AUTHORIZED: 1,
    DENIED: 0,
  },
  EventType: {
    PRESS: 1,
    DELIVERED: 2,
  },
}))

jest.mock("@react-native-firebase/messaging", () => ({
  __esModule: true,
  default: jest.fn(() => ({
    registerDeviceForRemoteMessages: jest.fn(),
    getToken: jest.fn(),
    onMessage: jest.fn(() => jest.fn()),
    setBackgroundMessageHandler: jest.fn(),
    onTokenRefresh: jest.fn(() => jest.fn()),
    getInitialNotification: jest.fn(() => jest.fn()),
    onNotificationOpenedApp: jest.fn(() => jest.fn()),
  })),
}))

jest.mock("react-native-keychain", () => ({
  setInternetCredentials: jest.fn().mockResolvedValue(true),
}))

jest.mock("react-native-keyboard-controller", () => mockKeyboardController)

jest.mock("react-native-blurhash", () => {
  const ReactNative = require("react-native")
  return {
    Blurhash: ReactNative.View as any,
  }
})

/**
 * Mocks for our code
 */

// Native modules

type OurNativeModules = typeof LegacyNativeModules & { ArtsyNativeModule: typeof ArtsyNativeModule }

function getNativeModules(): OurNativeModules {
  return {
    ARTNativeScreenPresenterModule: {
      presentAugmentedRealityVIR: jest.fn(),
      presentEmailComposerWithBody: jest.fn(),
      presentEmailComposerWithSubject: jest.fn(),
    },
    ARTDeeplinkTimeoutModule: {
      invalidateDeeplinkTimeout: jest.fn(),
    },

    ARCocoaConstantsModule: {
      UIApplicationOpenSettingsURLString: "UIApplicationOpenSettingsURLString",
      AREnabled: true,
      CurrentLocale: "en_US",
      LocalTimeZone: "",
    },

    ARNotificationsManager: {
      getConstants: jest.fn(() => ({
        userAgent: "Jest Unit Tests",
        authenticationToken: "authenticationToken",
        launchCount: 1,
        userID: "userID",
        userEmail: "user@example.com",
      })),
      postNotificationName: jest.fn(),
      didFinishBootstrapping: jest.fn(),
      reactStateUpdated: jest.fn(),
    },
    ARTemporaryAPIModule: {
      fetchNotificationPermissions: jest.fn(),
      markNotificationsRead: jest.fn(),
      setApplicationIconBadgeNumber: jest.fn(),
      getUserEmail: jest.fn(),
    },
    ARPHPhotoPickerModule: {
      requestPhotos: jest.fn(),
    },
    ArtsyNativeModule: {
      launchCount: 3,
      gitCommitShortHash: "de4dc0de",
      isBetaOrDev: true,
      updateAuthState: jest.fn(),
      getPushToken: jest.fn(),
      getRecentPushPayloads: jest.fn(),
      clearUserData: jest.fn(),
      moveTaskToBack: jest.fn(),
      getStorefrontCountryCode: jest.fn().mockResolvedValue("USA"),
    },
  }
}

jest.mock("app/NativeModules/LegacyNativeModules", () => ({
  LegacyNativeModules: {
    ARTNativeScreenPresenterModule: {
      presentAugmentedRealityVIR: jest.fn(),
      presentEmailComposerWithBody: jest.fn(),
      presentEmailComposerWithSubject: jest.fn(),
    },
    ARTDeeplinkTimeoutModule: {
      invalidateDeeplinkTimeout: jest.fn(),
    },
    ARCocoaConstantsModule: {
      UIApplicationOpenSettingsURLString: "UIApplicationOpenSettingsURLString",
      AREnabled: true,
      CurrentLocale: "en_US",
      LocalTimeZone: "",
    },
    ARNotificationsManager: {
      getConstants: jest.fn(() => ({
        userAgent: "Jest Unit Tests",
        authenticationToken: "authenticationToken",
        launchCount: 1,
        userID: "userID",
        userEmail: "user@example.com",
      })),
      postNotificationName: jest.fn(),
      didFinishBootstrapping: jest.fn(),
      reactStateUpdated: jest.fn(),
    },
    ARTemporaryAPIModule: {
      fetchNotificationPermissions: jest.fn(),
      markNotificationsRead: jest.fn(),
      setApplicationIconBadgeNumber: jest.fn(),
      getUserEmail: jest.fn(),
    },
    ARPHPhotoPickerModule: {
      requestPhotos: jest.fn(),
    },
    ArtsyNativeModule: {
      launchCount: 3,
      gitCommitShortHash: "de4dc0de",
      isBetaOrDev: true,
      updateAuthState: jest.fn(),
      clearUserData: jest.fn(),
      getPushToken: jest.fn(),
      getRecentPushPayloads: jest.fn(),
      getStorefrontCountryCode: jest.fn().mockResolvedValue("USA"),
    },
  },
}))

Object.assign(NativeModules, getNativeModules())

const mockedModule = (path: string, mockModuleName: string) => jest.mock(path, () => mockModuleName)
mockedModule("./app/Components/Gene/Header.tsx", "Header")

jest.mock("app/utils/track/providers", () => ({
  ...jest.requireActual("app/utils/track/providers"),
  postEventToProviders: jest.fn(),
}))

const { createMockEnvironment } = require("relay-test-utils")
let mockEnvironment = createMockEnvironment()
jest.mock("app/system/relay/defaultEnvironment", () => {
  const mockedFunction = () => mockEnvironment
  return {
    getRelayEnvironment: mockedFunction,
    getMockRelayEnvironment: mockedFunction,
    bottomTabsRelayEnvironment: mockEnvironment,
  }
})
const resetMockEnvironment = () => {
  mockEnvironment = createMockEnvironment()
}
// resetting relay mock env before each test is needed, for a clean env to resolve on.
beforeEach(() => {
  resetMockEnvironment()
})

jest.mock("app/utils/hooks", () => {
  const React = require("react")
  const screenDimensions: ScreenDimensionsWithSafeAreas = {
    width: 380,
    height: 550,
    orientation: "portrait",
    size: "small",
    isSmallScreen: true,
    safeAreaInsets: {
      top: 20,
      left: 0,
      right: 0,
      bottom: 0,
    },
  }

  return {
    ScreenDimensionsContext: {
      Consumer: ({ children }: any) => children(screenDimensions),
    },
    ProvideScreenDimensions: ({ children }: React.PropsWithChildren<{}>) => {
      return React.createElement(React.Fragment, null, children)
    },
    useScreenDimensions: () => screenDimensions,
    useOffscreenStyle: () => ({}),
  }
})

jest.mock("app/NativeModules/NotificationsManager.tsx", () => ({
  NotificationsManager: new (require("events").EventEmitter)(),
}))

jest.mock("app/system/navigation/navigate", () => ({
  navigate: jest.fn(),
  goBack: jest.fn(),
  dismissModal: jest.fn(),
  popToRoot: jest.fn(),
  switchTab: jest.fn(),
  navigationEvents: new (require("events").EventEmitter)(),
  EntityType: { partner: "partner", fair: "fair" },
  SlugType: { partner: "partner", fair: "fair" },
}))

jest.mock("app/utils/track/SegmentTrackingProvider", () => ({
  SegmentTrackingProvider: {
    setup: () => null,
    identify: jest.fn(),
    postEvent: () => null,
  },
}))

jest.mock("app/utils/track/providers.tsx", () => ({
  postEventToProviders: jest.fn(),
  _addTrackingProvider: jest.fn(),
}))

jest.mock("app/system/navigation/useReloadedDevNavigationState", () => ({
  clearNavState: jest.fn(),
  useReloadedDevNavigationState: jest.fn(() => ({
    isReady: true,
    initialState: undefined,
    saveSession: jest.fn(),
  })),
}))

jest.mock("@gorhom/bottom-sheet", () => {
  const { View } = require("react-native")
  const bottomSheetMock = require("@gorhom/bottom-sheet/mock")

  /**
   * The bundled mock stubs `present`/`dismiss` without firing `onAnimate`/`onDismiss`. This
   * mirrors the real component, including firing `onDismiss` a tick later, so timing-dependent tests stay honest.
   */
  class BottomSheetModal extends bottomSheetMock.BottomSheetModal {
    isPresented = false

    present(data: unknown) {
      if (this.isPresented) {
        return
      }
      this.isPresented = true
      super.present(data)
      this.props.onAnimate?.(-1, 0)
    }

    dismiss() {
      if (!this.isPresented) {
        return
      }
      this.isPresented = false
      super.dismiss()
      Promise.resolve().then(() => this.props.onDismiss?.())
    }

    close() {
      this.dismiss()
    }

    forceClose() {
      this.dismiss()
    }
  }

  return {
    __esModule: true,
    SCROLLABLE_TYPE: {},
    createBottomSheetScrollableComponent: jest.fn().mockReturnValue(View),
    ...bottomSheetMock,
    BottomSheetModal,
  }
})

jest.mock("@shopify/flash-list", () => {
  const React = require("react")
  const { FlatList } = require("react-native")

  // The real FlashList never needs these props for `scrollToIndex` (it measures items itself), but
  // the mocked FlatList does — omitting them throws React Native's own invariant on scrollToIndex.
  const MockFlashList = React.forwardRef((props: any, ref: any) => (
    <FlatList onScrollToIndexFailed={() => {}} {...props} ref={ref} />
  ))

  return {
    ...jest.requireActual("@shopify/flash-list"),
    FlashList: MockFlashList,
  }
})

jest.mock("react-native-collapsible-tab-view", () => {
  const getMockCollapsibleTabs =
    require("app/utils/tests/getMockCollapsibleTabView").getMockCollapsibleTabs
  return getMockCollapsibleTabs()
})

jest.mock("prettier", () => ({
  format: jest.fn((content) => content), // just return content as-is for tests
}))

jest.mock("@react-native-community/geolocation", () => ({
  addListener: jest.fn(),
  getCurrentPosition: jest.fn(),
  removeListeners: jest.fn(),
  requestAuthorization: jest.fn(),
  setConfiguration: jest.fn(),
  startObserving: jest.fn(),
  setRNConfiguration: jest.fn(),
  stopObserving: jest.fn(),
}))

jest.mock("@react-native-documents/picker", () => ({
  pick: jest.fn(),
  types: { images: "image/*", pdf: "application/pdf", docx: "docx", doc: "doc" },
}))

jest.mock("app/utils/queryPrefetching", () => ({
  usePrefetch: jest.fn(() => jest.fn()),
}))

jest.mock("app/utils/Sentinel", () => {
  const { View } = require("react-native")

  return {
    __esModule: true,
    Sentinel: View,
  }
})

jest.mock("app/system/notifications/getNotificationsPermissions", () => ({
  getNotificationPermissionsStatus: mockFetchNotificationPermissions,
  tryGetNotificationPermissionsStatus: jest.fn().mockResolvedValue(null),
  PushAuthorizationStatus: {
    NotDetermined: "notDetermined",
    Authorized: "authorized",
    Denied: "denied",
  },
}))
