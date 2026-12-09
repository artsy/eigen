import { useToast } from "app/Components/Toast/toastHook"
import { GlobalStore, unsafe__getEnvironment } from "app/store/GlobalStore"
import { setupSentry } from "app/system/errorReporting/setupSentry"
import { echoLaunchJson } from "app/utils/jsonFiles"
import Keys from "react-native-keys"

interface FeatureDescriptorCommonTypes {
  /** Provide a short description for the Dev Menu. */
  readonly description?: string

  /** Whether or not to show the feature flag in the Dev Menu. Consider also providing a description. */
  readonly showInDevMenu?: boolean
}

export interface FeatureDescriptorReadyForRelease {
  /**
   * Set readyForRelease to `true` when the feature is ready to be exposed outside of dev mode.
   * If an echo flag key is specified, the echo flag's value will be used after this
   * is set to `true`.
   */
  readonly readyForRelease: true
  /**
   * Provide an echo feature flag key to allow this feature to be toggled globally via echo.
   * Make sure to add the flag to echo before setting this value. Then run `./scripts/setup/update-echo`.
   */
  readonly echoFlagKey: string
}

interface FeatureDescriptorNotReadyForRelease {
  /**
   * Set readyForRelease to `false` when the feature is still in progress.
   */
  readonly readyForRelease: false

  readonly echoFlagKey?: string
}

export type FeatureDescriptor = (
  | FeatureDescriptorReadyForRelease
  | FeatureDescriptorNotReadyForRelease
) &
  FeatureDescriptorCommonTypes

export type FeatureName = keyof typeof features

export const features = {
  ARDefaultToLastSavedList: {
    readyForRelease: true,
    description: "Default artwork save to the last-used list",
    echoFlagKey: "ARDefaultToLastSavedList",
    showInDevMenu: true,
  },
  ARDarkModeSupport: {
    readyForRelease: true,
    description: "Support dark mode",
    echoFlagKey: "ARDarkModeSupport",
  },
  ARImpressionsTrackingHomeItemViews: {
    description: "Enable Tracking Items views on Home Screen",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "ARImpressionsTrackingHomeItemViews",
  },
  AREnableNewAuctionsRailCard: {
    description: "Enable New Auctions Home Rail Card",
    readyForRelease: true,
    echoFlagKey: "AREnableNewAuctionsRailCard",
  },
  AREnableAdditionalSiftAndroidTracking: {
    description: "Send additional events to Sift on Android",
    readyForRelease: true,
    echoFlagKey: "AREnableAdditionalSiftAndroidTracking",
  },
  AREnableAuctionHeaderAlertCTA: {
    description: "Enable Auction Header Alert CTA",
    readyForRelease: true,
    echoFlagKey: "AREnableAuctionHeaderAlertCTA",
  },
  ARShowCreateAlertInArtistArtworksListFooter: {
    description: "Show create alert in artist artworks list footer",
    readyForRelease: true,
    echoFlagKey: "ARShowCreateAlertInArtistArtworksListFooter",
  },
  AREnabledDiscoverDailyNegativeSignals: {
    description: "Enable negative signals in Discover Daily",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnabledDiscoverDailyNegativeSignals",
  },
  AREnablePartnerOffersNotificationSwitch: {
    description: "Enable partner offers notification switch",
    readyForRelease: true,
    echoFlagKey: "AREnablePartnerOffersNotificationSwitch",
  },
  AREnablePartnerOffer: {
    description: "Enable partner offer content in the app",
    readyForRelease: true,
    echoFlagKey: "AREnablePartnerOffer",
  },
  AREnableExpiredPartnerOffers: {
    description: "Enable expired partner offers handling",
    readyForRelease: true,
    echoFlagKey: "AREnableExpiredPartnerOffers",
  },
  AREnableProgressiveOnboardingAlerts: {
    description: "Enable progressive onboarding alerts",
    readyForRelease: true,
    echoFlagKey: "AREnableProgressiveOnboardingAlerts",
  },
  AREnableArtworkListOfferability: {
    description: "Enable Parnter Offer v1.5, edit sharing artwork list with partners for offers",
    readyForRelease: true,
    echoFlagKey: "AREnableArtworkListOfferability",
  },

  AREnableAlertBottomSheet: {
    description: "Enable tapping on alerts to show bottom sheet",
    readyForRelease: true,
    echoFlagKey: "AREnableAlertBottomSheet",
  },
  AREnableCollectionsWithoutHeaderImage: {
    description: "Remove the header image from collections",
    readyForRelease: true,
    echoFlagKey: "AREnableCollectionsWithoutHeaderImage",
  },
  AREnablePaymentFailureBanner: {
    description: "Enable payment failure banner",
    readyForRelease: true,
    echoFlagKey: "AREnablePaymentFailureBanner",
  },
  AREnableViewPortPrefetching: {
    description: "Enable viewport prefetching",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnableViewPortPrefetching",
  },
  AREnableHidingDislikedArtworks: {
    description: "Enable hiding disliked artworks",
    readyForRelease: true,
    echoFlagKey: "AREnableHidingDislikedArtworks",
  },
  AREnableRedirectForVideoFeatureType: {
    readyForRelease: true,
    description: "Enable Redirecting feature pages with video to webviews",
    echoFlagKey: "AREnableRedirectForVideoFeatureType",
  },
  AREnableFeatureVideoPhase2Type: {
    readyForRelease: true,
    description: "Enable feature videos phase 2, falls back to webview if disabled",
    echoFlagKey: "AREnableFeatureVideoPhase2Type",
  },
  AREnableConversationPartnerOffers: {
    readyForRelease: true,
    description: "Show partner offers in convos",
    showInDevMenu: true,
    echoFlagKey: "AREnableConversationPartnerOffers",
  },
  AREnableConversationsRealtime: {
    showInDevMenu: true,
    readyForRelease: true,
    description: "Update conversations in real time over websockets",
    echoFlagKey: "AREnableConversationsRealtime",
  },
  AREnableTrendingSearchesInSearchModal: {
    description: "Show trending artists and artworks in the search overlay",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnableTrendingSearchesInSearchModal",
  },
  AREnableFollowShowsAndFairs: {
    description: "Enable following Shows & Fairs (screen buttons + Favorites Fairs tab)",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnableFollowShowsAndFairs",
  },
  AREnableArtsyLens: {
    description: "Enable Artsy Lens (reverse-image-search camera) entry points",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnableArtsyLens",
  },
  AREnableArtAssistant: {
    description: "Enable Art Assistant entry points",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnableArtAssistant",
  },
  // TODO: Remove both search chip flags once design picks a variant
  AREnableArtAssistantSearchChipHideOnScroll: {
    description: "Hide the search overlay's Ask Art Assistant chip while scrolling results",
    readyForRelease: false,
    showInDevMenu: true,
  },
  AREnableArtAssistantSearchChipEditPrompt: {
    description:
      "Open Art Assistant from the search chip with the query ready to edit instead of sending it",
    readyForRelease: false,
    showInDevMenu: true,
  },
  AREnableArtAssistantImageSearch: {
    description: "Enable searching by image in Art Assistant",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnableArtAssistantImageSearch",
  },
  AREnableArtAssistantVoiceInput: {
    description: "Enable dictating prompts in Art Assistant",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnableArtAssistantVoiceInput",
  },
  AREnableCityGuideItineraries: {
    description: "Enable City Guide Itineraries",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnableCityGuideItineraries",
  },
  AREnableCityGuideEditorialContent: {
    description: "Enable City Guide event videos and Artsy Editorial articles",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnableCityGuideEditorialContent",
  },
  AREnableCityGuideShowsForYou: {
    description: "Rank City Guide's current shows by the signed-in user's taste",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnableCityGuideShowsForYou",
  },
  AREnableCityGuideArticlesForYou: {
    description: "Enable the recommended articles rows in the City Guide's Artsy Editorial section",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnableCityGuideArticlesForYou",
  },
  AREnableHomeViewCityGuidesRail: {
    description: "Show the City Guides rail on the home view",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnableHomeViewCityGuidesRail",
  },
  AREnableSellMyCollectionArtwork: {
    description: "Enable the new Sell My Collection Artwork experience",
    readyForRelease: false,
    showInDevMenu: true,
  },
  AREnableEnrichedMarkdown: {
    description: "Render markdown natively with enriched-markdown (all call sites)",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnableEnrichedMarkdown",
  },
  AREnableNewHomeFeed: {
    description: "Enable new home feed experience",
    readyForRelease: false,
    showInDevMenu: true,
    echoFlagKey: "AREnableNewHomeFeed",
  },
  AREnableShareShowPartnerFeature: {
    description: "Show a share button on show, partner and feature screens",
    readyForRelease: true,
    showInDevMenu: true,
    echoFlagKey: "AREnableShareShowPartnerFeature",
  },
  AREnableArtistStory: {
    description: "Show the artist's Story on the artist screen",
    readyForRelease: false,
    showInDevMenu: true,
    echoFlagKey: "AREnableArtistStory",
  },
} satisfies { [key: string]: FeatureDescriptor }

export interface DevToggleDescriptor {
  /**
   * Provide a short description for the Dev Menu.
   */
  readonly description: string
  /**
   * Provide some action/thunk to run when the toggle value is changed.
   */
  readonly onChange?: (value: boolean, { toast }: { toast: ReturnType<typeof useToast> }) => void
}

export type DevToggleName = keyof typeof devToggles

export const devToggles: { [key: string]: DevToggleDescriptor } = {
  DTShowPrefetchingIndicator: {
    description: "Show prefetching indicator",
  },
  DTShowPlayground: {
    description: "Show Playground",
  },
  DTShowQuickAccessInfo: {
    description: "Quick Access Info",
  },
  DTDisableEchoRemoteFetch: {
    description: "Disable fetching remote echo",
    onChange: (value, { toast }) => {
      if (value) {
        GlobalStore.actions.artsyPrefs.echo.setEchoState(echoLaunchJson())
        toast.show("Loaded bundled echo config", "middle")
      } else {
        GlobalStore.actions.artsyPrefs.echo.fetchRemoteEcho()
        toast.show("Fetched remote echo config", "middle")
      }
    },
  },
  DTShowAnalyticsVisualiser: {
    description: "Analytics visualiser",
  },
  DTLocationDetectionVisialiser: {
    description: "Location detection visualiser",
  },
  DTCacheHitsVisialiser: {
    description: "Cache hits visualiser",
  },
  DTShowNavigationVisualiser: {
    description: "Navigation visualiser",
  },
  DTEasyMyCollectionArtworkCreation: {
    description: "MyCollection artworks easy add",
  },
  DTShowArtworkInternalIDOnRails: {
    description: "Show artwork internal ID on artwork rails",
  },
  DTMyCollectionDeleteAllArtworks: {
    description: "MyCollection delete all artworks",
  },
  DTShowWebviewIndicator: {
    description: "Webview indicator",
  },
  DTHideAllOnboardingPopovers: {
    description: "Hide all onboarding popovers",
  },
  DTShowInstagramShot: {
    description: "Instagram viewshot debug",
  },
  DTDebugSentry: {
    description: "Enable sentry debug mode and send exceptions to sentry",
    onChange: (value, { toast }) => {
      if (!Keys.secureFor("SENTRY_DSN")) {
        toast.show(
          `No Sentry DSN available ${
            __DEV__ ? "Set it in keys.shared.json and re-build the app." : ""
          }`,
          "middle"
        )
        return
      }

      const environment = unsafe__getEnvironment()
      setupSentry({
        environment: environment.env,
        debug: value,
      })

      if (value) {
        toast.show("Sentry debugging enabled", "middle")
      } else {
        toast.show("Sentry debugging disabled", "middle")
      }
    },
  },
  DTUseProductionUnleash: {
    description: "Use Production Unleash",
  },
  DTShowErrorInLoadFailureView: {
    description: "Show error in load failure view",
  },
  DTDisableNavigationStateRehydration: {
    description:
      "Disable navigation state rehydration. This change only affects DEV builds. In release builds, navigation state is never rehydrated.",
  },
}

export const isDevToggle = (name: FeatureName | DevToggleName): name is DevToggleName => {
  return Object.keys(devToggles).includes(name as string)
}
