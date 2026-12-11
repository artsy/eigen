import { NativeModules, Platform } from "react-native"
import { LegacyNativeModules } from "./LegacyNativeModules"

/**
 * Cross-platform native module facade.
 * All new artsy-specific native bridge code should be exposed here.
 * Any legacy iOS native bridge code that is made cross-platform should also be exposed here.
 */

export const ArtsyNativeModule = {
  launchCount:
    Platform.OS === "ios"
      ? LegacyNativeModules.ARNotificationsManager.getConstants().launchCount
      : (NativeModules.ArtsyNativeModule.getConstants().launchCount as number),
  gitCommitShortHash: NativeModules.ArtsyNativeModule.gitCommitShortHash,
  isBetaOrDev:
    Platform.OS === "ios"
      ? NativeModules.ArtsyNativeModule.isBetaOrDev
      : (NativeModules.ArtsyNativeModule.getConstants().isBeta as boolean) || __DEV__,
  /**
   * ISO 3166-1 alpha-3 country code of the App Store the app was installed from (e.g. "CHN"),
   * or null when unknown or on Android.
   */
  getStorefrontCountryCode: async (): Promise<string | null> => {
    if (Platform.OS !== "ios") {
      return null
    }
    return (await NativeModules.ArtsyNativeModule.getStorefrontCountryCode()) ?? null
  },
  /**
   * Backgrounds the app (Android only). No-op on iOS, which has no hardware back button.
   */
  moveTaskToBack: () => {
    if (Platform.OS === "android") {
      NativeModules.ArtsyNativeModule.moveTaskToBack()
    }
  },
}
