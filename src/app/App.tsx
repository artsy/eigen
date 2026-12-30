import { GoogleSignin } from "@react-native-google-signin/google-signin"
import { useNetworkActivityDevTools } from "@rozenite/network-activity-plugin"
import { usePerformanceMonitorDevTools } from "@rozenite/performance-monitor-plugin"
import * as Sentry from "@sentry/react-native"
import { Navigation } from "app/Navigation/Navigation"
import { routeScreens } from "app/Navigation/routeScreens"
import { GlobalStore, unsafe__getEnvironment, unsafe_getDevToggle } from "app/store/GlobalStore"
import { useExpireLastSavedListOnForeground } from "app/store/LastSavedListModel"
import { DevMenuWrapper } from "app/system/devTools/DevMenu/DevMenuWrapper"
import { useE2EInitialization } from "app/system/devTools/useE2EInitialization"
import { useRageShakeDevMenu } from "app/system/devTools/useRageShakeDevMenu"
import { setupSentry } from "app/system/errorReporting/setupSentry"
import { usePushNotifications } from "app/system/notifications/usePushNotifications"
import { usePurgeCacheOnAppUpdate } from "app/system/relay/usePurgeCacheOnAppUpdate"
import { addTrackingProvider } from "app/utils/track"
import {
  SEGMENT_TRACKING_PROVIDER,
  SegmentTrackingProvider,
} from "app/utils/track/SegmentTrackingProvider"
import { useDeepLinks } from "app/utils/useDeepLinks"
import { useHideSplashScreen } from "app/utils/useHideSplashScreen"
import { useIdentifyUser } from "app/utils/useIdentifyUser"
import { useListenToThemeChange } from "app/utils/useListenToThemeChange"
import { usePushPermissionTracking } from "app/utils/usePushPermissionTracking"
import { useRefreshUserAccessToken } from "app/utils/useRefreshUserAccessToken"
import { useSiftConfig } from "app/utils/useSiftConfig"
import { useStripeConfig } from "app/utils/useStripeConfig"
import { useTrackAppState } from "app/utils/useTrackAppState"
import { useEffect } from "react"
import { NativeModules, View } from "react-native"
import { Settings } from "react-native-fbsdk-next"
import "react-native-get-random-values"
import Keys from "react-native-keys"
import { useWebViewCookies } from "./Components/ArtsyWebView"
import { Providers } from "./Providers"
import { ForceUpdate } from "./Scenes/ForceUpdate/ForceUpdate"
import { DynamicIslandEnvironmentIndicator } from "./utils/DynamicIslandEnvironmentIndicator"
import {
  initializeQueryPrefetchingScreens,
  useInitializeQueryPrefetching,
} from "./utils/queryPrefetching"
import { ConsoleTrackingProvider } from "./utils/track/ConsoleTrackingProvider"
import { useFreshInstallTracking } from "./utils/useFreshInstallTracking"
import { usePreferredThemeTracking } from "./utils/usePreferredThemeTracking"
import { useScreenReaderAndFontScaleTracking } from "./utils/useScreenReaderAndFontScaleTracking"
import useSyncNativeAuthState from "./utils/useSyncAuthState"

require("./system/ignoreLogs")
require("./system/ignoreEmptyKeyboard")

if (__DEV__) {
  // Don't open RN dev menu with shake. We use it for our own Dev Menu.
  NativeModules.DevSettings.setIsShakeToShowDevMenuEnabled(false)
}

// Prefetching needs the screens' queries. They're passed in here, not imported by
// queryPrefetching, so the many components that prefetch don't import every screen.
initializeQueryPrefetchingScreens(routeScreens)

// Sentry must be setup early in the app lifecycle to hook into navigation
const debugSentry = unsafe_getDevToggle("DTDebugSentry")
const environment = unsafe__getEnvironment()
setupSentry({
  environment: environment.env,
  debug: debugSentry,
})

addTrackingProvider(SEGMENT_TRACKING_PROVIDER, SegmentTrackingProvider)
addTrackingProvider("console", ConsoleTrackingProvider)

const Main = () => {
  // Rozenite plugins
  useNetworkActivityDevTools()
  usePerformanceMonitorDevTools()
  // Rozenite plugins end

  useRageShakeDevMenu()
  useE2EInitialization()

  useEffect(() => {
    const oss = Keys.OSS
    if (oss === "true") {
      return
    }
    if (Keys.OSS !== "true") {
      GoogleSignin.configure({
        webClientId: "673710093763-hbj813nj4h3h183c4ildmu8vvqc0ek4h.apps.googleusercontent.com",
        iosClientId: "673710093763-mjnb33vmcd74p4io0kbc2d8mkpj9jnh7.apps.googleusercontent.com",
      })
    }
    Settings.initializeSDK()
  }, [])
  const isHydrated = GlobalStore.useAppState((state) => state.sessionState.isHydrated)
  const isUserIdentified = GlobalStore.useAppState(
    (state) => state.auth.sessionState.isUserIdentified
  )

  const forceUpdateMessage = GlobalStore.useAppState(
    (state) => state.artsyPrefs.echo.forceUpdateMessage
  )

  useStripeConfig()
  useSiftConfig()
  useWebViewCookies()
  useDeepLinks()
  useInitializeQueryPrefetching()
  useIdentifyUser()
  useSyncNativeAuthState()
  useRefreshUserAccessToken()
  usePushNotifications()
  usePreferredThemeTracking()
  useScreenReaderAndFontScaleTracking()
  usePushPermissionTracking()
  useFreshInstallTracking()
  usePurgeCacheOnAppUpdate()
  useHideSplashScreen()
  useListenToThemeChange()
  useTrackAppState()
  useExpireLastSavedListOnForeground()

  if (!isHydrated || !isUserIdentified) {
    return <View />
  }

  if (forceUpdateMessage) {
    return <ForceUpdate forceUpdateMessage={forceUpdateMessage} />
  }

  return <Navigation />
}

const InnerApp = () => {
  return (
    <Providers>
      <DevMenuWrapper>
        <Main />
      </DevMenuWrapper>

      <DynamicIslandEnvironmentIndicator />
    </Providers>
  )
}

const SentryApp = !__DEV__ || debugSentry ? Sentry.wrap(InnerApp) : InnerApp
export const App = SentryApp
