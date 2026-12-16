import { Flex } from "@artsy/palette-mobile"
import { unsafe__getEnvironment } from "app/store/GlobalStore"
import { replaceParams } from "app/system/navigation/utils/replaceParams"
import { compact, omit } from "lodash"
import { stringify } from "query-string"
import { Platform } from "react-native"
import type { NativeStackNavigationOptions } from "@react-navigation/native-stack"
import type { ArtsyWebViewConfig } from "app/Components/ArtsyWebView"
import type { BottomTabType } from "app/Scenes/BottomTabs/BottomTabType"
import type { GraphQLTaggedNode } from "react-relay"

/**
 * The route table: which path opens which screen, and how. It must not import any screen.
 * Nearly every file reaches this table through `navigate`, so a screen import here would make
 * every test depend on every screen (`jest --findRelatedTests` / `--changedSince` would select
 * almost all tests for any change). Screens are attached by name in `routeScreens.ts`.
 */

export interface ViewOptions {
  alwaysPresentModally?: boolean
  hidesBottomTabs?: boolean
  // If this module is the root view of a particular tab, name it here
  isRootViewForTabName?: BottomTabType
  // If this module should only be shown in one particular tab, name it here
  onlyShowInTabName?: BottomTabType
  screenOptions?: NativeStackNavigationOptions
  topTabsNavigatorOptions?: {
    topTabName: string
  }
}
// Default WebView Route Definition
const webViewRoute = ({
  path,
  config,
  screenOptions,
  shouldKeepQueryString = false,
}: {
  path: string
  config?: ArtsyWebViewConfig
  screenOptions?: NativeStackNavigationOptions
  /**
   * Load the page with the query string it was opened with, e.g. UTM tags.
   * Otherwise the web view loads the bare path.
   */
  shouldKeepQueryString?: boolean
}) => {
  return {
    path,
    name: config?.alwaysPresentModally ? "ModalWebView" : "ReactWebView",
    options: {
      alwaysPresentModally: config?.alwaysPresentModally,
      screenOptions: {
        gestureEnabled: false,
        headerShown: false,
        ...screenOptions,
      },
    },
    injectParams: (params: any) => ({
      url: shouldKeepQueryString
        ? withQueryString({ path, params })
        : replaceParams(path, params),
      isPresentedModally: !!config?.alwaysPresentModally,
      ...config,
    }),
  } as const
}

/**
 * Route params hold the path's own params and the query string's, merged.
 * This fills in the path and puts everything else back as the query string.
 */
const withQueryString = ({ path, params }: { path: string; params: Record<string, any> }) => {
  const pathKeys = path
    .split("/")
    .filter((part) => part.startsWith(":"))
    .map((part) => part.slice(1))
  const query = stringify(omit(params, [...pathKeys, "*"]))
  const url = replaceParams(path, params)

  return query ? `${url}?${query}` : url
}

export type ModuleDescriptor<T = string> = {
  path: string
  name: T
  Component: React.ComponentType<any>
  options?: ViewOptions
  /**
   * If the route has a query, you can specify it here. The query will be used to prefetch data for the route.
   */
  queries?: GraphQLTaggedNode[]
  /**
   * Here variables can be specified for each query. The variables will be merged with the route params.
   */
  prepareVariables?: ((params: any) => object)[]
  injectParams?: (params: any) => any
}

/** A route without its screen: the screen, its queries and their variables live in `routeScreens.ts`. */
export type RouteDefinition<T = string> = Omit<
  ModuleDescriptor<T>,
  "Component" | "queries" | "prepareVariables"
>

/** What `routeScreens.ts` gives each module: its screen, and the queries to prefetch for it. */
export type RouteScreen = Pick<ModuleDescriptor, "Component" | "queries" | "prepareVariables">
export type RouteScreens = Record<AppModule, RouteScreen>

// little helper function to make sure we get both intellisense and good type information on the result
function defineRoutes<T extends string>(obj: Array<RouteDefinition<T>>) {
  return obj
}

export type AppModule = (typeof artsyDotNetRoutes | typeof liveDotArtsyRoutes)[0]["name"]

export const artsyDotNetRoutes = defineRoutes([
  {
    path: "/",
    name: "Home",
    options: {
      isRootViewForTabName: "home",
      onlyShowInTabName: "home",
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/about",
    name: "About",
    options: {
      screenOptions: {
        headerTitle: "About",
      },
    },
  },
  {
    path: "/notifications",
    name: "Activity",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/notification/:notificationID",
    name: "ActivityItem",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/art-assistant",
    name: "ArtAssistant",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/article/:articleID",
    name: "Article",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/article/:articleID/slideshow",
    name: "ArticleSlideShow",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    // Alias for article URLs prefixed with an ignorable vanity/profile segment
    path: "/:ignore/article/:articleID",
    name: "Article",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    // A post is just an article; force redirects /post/:id to the article page
    path: "/post/:articleID",
    name: "Article",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    // A series item is just an article; force redirects /series/:id to the article page.
    path: "/series/:articleID",
    name: "Article",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    // /series/:ignore/:articleID — same as above but with an ignorable vanity segment
    path: "/series/:ignore/:articleID",
    name: "Article",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/articles",
    name: "Articles",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/artist-series/:artistSeriesID",
    name: "ArtistSeries",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/artist/:artistID",
    name: "Artist",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/artist/:artistID/articles",
    name: "ArtistArticles",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/artist/:artistID/artist-series",
    name: "FullArtistSeriesList",
    options: {
      screenOptions: {
        headerTitle: "Artist Series",
      },
    },
  },
  {
    path: "/artist/:artistID/auction-result/:auctionResultInternalID",
    name: "AuctionResult",
  },
  {
    // Standalone auction result page (force redirects here).
    path: "/auction-result/:auctionResultInternalID",
    name: "AuctionResult",
  },
  {
    path: "/artist/:artistID/auction-results",
    name: "Artist",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },

    injectParams: (params) => ({
      ...params,
      initialTab: "Insights",
    }),
  },
  {
    path: "/artist/:artistID/artworks",
    name: "Artist",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
    injectParams: (params) => ({
      ...params,
      initialTab: "Artworks",
      scrollToArtworksGrid: true,
    }),
  },
  {
    path: "/artist/:artistID/shows",
    name: "ArtistShows",
  },
  {
    path: "/artist/:artistID/cv",
    name: "ArtistCV",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  // Routes `/artist/:artistID/*` and `"/:profile_id_ignored/artist/:artistID"`
  // MUST go together The following two
  {
    path: "/artist/:artistID/*",
    name: "Artist",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/:profile_id_ignored/artist/:artistID",
    name: "Artist",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  }, // For artists in a gallery context, use the native artist view instead of a web view.

  {
    path: "/artwork-certificate-of-authenticity",
    name: "ArtworkCertificateAuthenticity",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/artwork-classifications",
    name: "ArtworkAttributionClassFAQ",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/artwork-list/:listID",
    name: "ArtworkList",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/artwork-recommendations",
    name: "ArtworkRecommendations",
    options: {
      screenOptions: {
        headerTitle: "Artwork Recommendations",
      },
    },
  },
  {
    path: "/artwork/:artworkID",
    name: "Artwork",
    options: {
      hidesBottomTabs: true,
    },
  },
  {
    path: "/artwork/:artworkID/medium",
    name: "ArtworkMedium",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/artwork/:artworkID/browse-similar-works",
    name: "BrowseSimilarWorks",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/artwork/:artworkID/similar",
    name: "SimilarArtworks",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    // Alias for artwork URLs with a trailing segment. Must stay below the more specific
    // /artwork/:artworkID/medium, /browse-similar-works and /similar routes (first match wins).
    path: "/artwork/:artworkID/:optional",
    name: "Artwork",
    options: {
      hidesBottomTabs: true,
    },
  },
  {
    path: "/auction-registration/:saleID",
    name: "AuctionRegistration",
    options: {
      alwaysPresentModally: true,
      screenOptions: {
        // Don't allow the screen to be swiped away by mistake
        gestureEnabled: false,
        headerShown: false,
      },
    },
  },
  {
    path: "/auction-results-for-artists-you-collect",
    name: "AuctionResultsForArtistsYouCollect",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/auction-results-for-artists-you-follow",
    name: "AuctionResultsForArtistsYouFollow",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/auction/:saleID",
    name: "Auction",
    options: { screenOptions: { headerShown: false } },
  },
  {
    path: "/auction/:saleID/bid/:artworkID",
    name: "AuctionBidArtwork",
    options: {
      alwaysPresentModally: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/auction/:saleID/buyers-premium",
    name: "AuctionBuyersPremium",
  },
  {
    path: "/auction/:saleID/info",
    name: "AuctionInfo",
  },
  {
    path: "/auctions",
    name: "Auctions",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/auctions/lots-for-you-ending-soon",
    name: "RecommendedAuctionLots",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/auctions/overview",
    name: "AuctionsOverview",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/city-fair/:citySlug",
    name: "CityFairList",
  },
  {
    path: "/city-save/:citySlug",
    name: "CitySavedList",
  },
  {
    path: "/city/:citySlug/:section",
    name: "CitySectionList",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/collect",
    name: "Collect",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/collections-by-category/:slug",
    name: "CollectionsByCategory",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/collection/:collectionID",
    name: "Collection",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/collection/:collectionID/artists",
    name: "FullFeaturedArtistList",
    options: {
      screenOptions: {
        headerTitle: "Featured Artists",
      },
    },
  },
  {
    path: "/conversation/:conversationID",
    name: "Conversation",
    options: {
      onlyShowInTabName: "inbox",
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/conversation/:conversationID/details",
    name: "ConversationDetails",
    options: {
      screenOptions: {
        headerTitle: "Details",
      },
    },
  },
  {
    path: "/lens",
    name: "Lens",
    options: {
      hidesBottomTabs: true,
      screenOptions: { headerShown: false, gestureEnabled: false, animation: "fade" },
    },
  },
  {
    path: "/dev-menu",
    name: "DevMenu",
    options: {
      alwaysPresentModally: true,
      screenOptions: {
        headerTitle: "Dev Settings",
        headerLeft: () => {
          return <Flex />
        },
      },
    },
  },
  {
    path: "/html",
    name: "HTMLTest",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/fair/:fairID",
    name: "Fair",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/fair/:fairID/articles",
    name: "FairArticles",
    options: {
      screenOptions: {
        headerTitle: "Articles",
      },
    },
  },
  {
    path: "/fair/:fairID/artists",
    name: "Fair",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
    injectParams: (params) => ({
      ...params,
      initialTab: "Exhibitors",
    }),
  },
  {
    path: "/fair/:fairID/artworks",
    name: "Fair",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
    injectParams: (params) => ({
      ...params,
      initialTab: "Artworks",
    }),
  },
  {
    path: "/fair/:fairID/exhibitors",
    name: "Fair",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
    injectParams: (params) => ({
      ...params,
      initialTab: "Exhibitors",
    }),
  },
  {
    path: "/fair/:fairID/followedArtists",
    name: "FairAllFollowedArtists",
    options: {
      screenOptions: {
        headerTitle: "Artworks",
      },
    },
  },
  {
    path: "/fair/:fairID/info",
    name: "FairMoreInfo",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/featured-fairs",
    name: "Featured Fairs",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/feature/:slug",
    name: "Feature",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/galleries-for-you",
    name: "GalleriesForYou",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/gene/:geneID",
    name: "Gene",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/home-view/sections/:id",
    name: "HomeViewSectionScreen",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/home-view/sections/:id/modal",
    name: "HomeViewSectionScreenModal",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/inbox",
    name: "Inbox",
    options: {
      isRootViewForTabName: "inbox",
      onlyShowInTabName: "inbox",
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/infinite-discovery",
    name: "InfiniteDiscovery",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        animation: "slide_from_bottom",
        gestureEnabled: false,
        headerShown: false,
      },
    },
  },
  {
    path: "/inquiry/:artworkID",
    name: "Inquiry",
    options: {
      alwaysPresentModally: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    // TODO: Rename to /city-guide/map maybe 🤷
    path: "/local-discovery",
    name: "LocalDiscovery",
    options: {
      screenOptions: {
        headerTransparent: true,
        headerShadowVisible: false,
        header: () => {
          return null
        },
      },
    },
  },
  {
    path: "/city-guide",
    name: "CityGuide",
    options: {
      screenOptions: {
        headerTransparent: true,
        headerShadowVisible: false,
        header: () => {
          return null
        },
      },
    },
  },
  {
    path: "/city-guide/:citySlug/itinerary/:itineraryId",
    name: "CityGuideItinerary",
    options: {
      screenOptions: {
        headerTransparent: true,
        headerShadowVisible: false,
        header: () => {
          return null
        },
      },
    },
  },
  {
    path: "/city-guide/:citySlug/itinerary/:itineraryId/stop/:stopId",
    name: "CityGuideCustomStop",
    options: {
      screenOptions: {
        // The screen renders its own Screen.Header, as the other City Guide screens do.
        headerShown: false,
      },
    },
  },
  {
    path: "/city-guide/:citySlug/itineraries",
    name: "CityItineraries",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/city-guide/:citySlug/events/:section",
    name: "CityEventList",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/city-guide/:citySlug/curated-guides",
    name: "CityCuratedGuides",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/city-guide/:citySlug/articles",
    name: "CityArticles",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/make-offer/:artworkID",
    name: "MakeOfferModal",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/my-account",
    name: "MyAccount",
    options: {
      screenOptions: {
        headerTitle: "Account Settings",
        headerShown: false,
      },
    },
  },
  {
    path: "/my-account/dark-mode",
    name: "DarkModeSettings",
    options: {
      screenOptions: {
        headerShown: false,
        headerTitle: "Dark Mode",
      },
      hidesBottomTabs: true,
    },
  },
  {
    path: "/my-account/delete-account",
    name: "MyAccountDeleteAccount",
  },
  {
    path: "/my-account/edit-email",
    name: "MyAccountEditEmail",
    options: {
      screenOptions: {
        headerShown: false,
        headerTitle: "Email",
      },
    },
  },
  {
    path: "/my-account/edit-password",
    name: "MyAccountEditPassword",
    options: {
      screenOptions: {
        headerShown: false,
        headerTitle: "Password",
      },
    },
  },
  {
    path: "/my-account/edit-phone",
    name: "MyAccountEditPhone",
    options: {
      screenOptions: {
        headerShown: false,
        headerTitle: "Phone Number",
      },
    },
  },
  {
    path: "/my-account/edit-price-range",
    name: "MyAccountEditPriceRange",
    options: {
      screenOptions: {
        headerShown: false,
        headerTitle: "Price Range",
      },
    },
  },
  {
    path: "/my-collection",
    name: "MyCollection",
    options: {
      screenOptions: {
        headerShown: false,
      },
      onlyShowInTabName: "profile",
    },
  },
  {
    path: "/my-collection/artists/new",
    name: "AddMyCollectionArtist",
    options: {
      screenOptions: {
        headerTitle: "Add New Artist",
      },
    },
    injectParams: (params) => ({
      ...params,
      useNativeHeader: true,
    }),
  },
  {
    path: "/my-collection/artwork/:artworkId",
    name: "MyCollectionArtwork",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/my-collection/artworks/:artworkID/edit",
    name: "MyCollectionArtworkEdit",
    options: {
      alwaysPresentModally: true,
      screenOptions: {
        gestureEnabled: false,
        headerShown: false,
      },
    },
  },
  {
    path: "/my-collection/artworks/new",
    name: "MyCollectionArtworkAdd",
    options: {
      alwaysPresentModally: true,
      screenOptions: {
        gestureEnabled: false,
        headerShown: false,
      },
    },
  },
  {
    path: "/my-collection/collected-artists/new",
    name: "MyCollectionAddCollectedArtists",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerTitle: "Add Artists You Collect",
        gestureEnabled: false,
      },
    },
  },
  {
    path: "/my-collection/sell",
    name: "Sell",
    options: {
      alwaysPresentModally: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/my-collection/resale-submissions/:resaleSubmissionID/edit",
    name: "SellEditListing",
    options: {
      alwaysPresentModally: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/my-collection/resale-submissions/:resaleSubmissionID",
    name: "MyCollectionListing",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/my-collection/career-highlights",
    name: "CareerHighlightsBigCardsSwiper",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/my-collection/median-sale-price-at-auction/:artistID",
    name: "MedianSalePriceAtAuction",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/my-collection/collected-artists/privacy-settings",
    name: "MyCollectionCollectedArtistsPrivacy",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        gestureEnabled: false,
        headerShown: false,
      },
    },
  },
  {
    path: "/complete-my-profile",
    name: "CompleteMyProfile",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/my-profile",
    name: "MyProfile",
    options: {
      isRootViewForTabName: "profile",
      onlyShowInTabName: "profile",
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/my-profile/edit",
    name: "MyProfileEditForm",
    options: {
      screenOptions: {
        headerTitle: "Edit Profile",
      },
    },
  },
  {
    path: "/my-profile/payment",
    name: "MyProfilePayment",
    options: {
      screenOptions: {
        headerTitle: "Payment",
        headerShown: false,
      },
    },
  },
  {
    path: "/my-profile/payment/new-card",
    name: "MyProfilePaymentNewCreditCard",
    options: {
      screenOptions: {
        headerTitle: "Add new card",
        headerShown: false,
      },
    },
  },
  {
    path: "/my-profile/push-notifications",
    name: "MyProfilePushNotifications",
    options: {
      screenOptions: {
        headerShown: false,
        headerTitle: "Push Notifications",
      },
    },
  },
  {
    path: "/my-profile/privacy",
    name: "MyProfilePrivacy",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/my-profile/terms-and-conditions",
    name: "MyProfileTermsAndConditions",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/news",
    name: "News",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    // A news item is just an article; force redirects /news/:id to the article page
    path: "/news/:articleID",
    name: "Article",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/new-for-you",
    name: "NewWorksForYou",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/new-works-from-galleries-you-follow",
    name: "NewWorksFromGalleriesYouFollow",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/orders",
    name: "OrderHistory",
    options: {
      screenOptions: {
        headerTitle: "Order History",
      },
    },
  },
  {
    path: "/partner-locations/:partnerID",
    name: "PartnerLocations",
  },
  {
    path: "/partner-offer/:partnerOfferID/checkout",
    name: "PartnerOfferContainer",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/partner/:partnerID/artists/:artistID",
    name: "Partner",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
    injectParams: (params) => ({
      ...params,
      initialTab: "Overview",
      artistSlug: params.artistID,
    }),
  },
  {
    path: "/partner/:partnerID/artists",
    name: "Partner",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
    injectParams: (params) => ({
      ...params,
      initialTab: "Overview",
      artistSlug: params.hashFragment,
    }),
  },
  {
    path: "/partner/:partnerID",
    name: "Partner",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/partner/:partnerID/shows",
    name: "Partner",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
    injectParams: (params) => ({
      ...params,
      initialTab: "Shows",
    }),
  },
  {
    path: "/partner/:partnerID/works",
    name: "Partner",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
    injectParams: (params) => ({
      ...params,
      initialTab: "Artworks",
    }),
  },

  {
    path: "/price-database",
    name: "PriceDatabase",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/privacy-request",
    name: "PrivacyRequest",
    options: {
      screenOptions: {
        headerShown: false,
        headerTitle: "Personal Data Request",
      },
    },
  },
  {
    path: "/purchase/:artworkID",
    name: "PurchaseModal",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/recently-viewed",
    name: "RecentlyViewed",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/search",
    name: "Search",
    options: {
      isRootViewForTabName: "search",
      onlyShowInTabName: "search",
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/favorites",
    name: "Favorites",
    options: {
      isRootViewForTabName: "favorites",
      onlyShowInTabName: "favorites",
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/favorites/alerts",
    name: "SavedSearchAlertsList",
    options: {
      topTabsNavigatorOptions: {
        topTabName: "alerts",
      },
      isRootViewForTabName: "favorites",
      onlyShowInTabName: "favorites",
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/favorites/alerts/:savedSearchAlertId/edit",
    name: "EditSavedSearchAlert",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/favorites/alerts/:alertId/artworks",
    name: "AlertArtworks",
    options: {
      hidesBottomTabs: true,
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/favorites/follows",
    name: "FollowedArtists",
    options: {
      topTabsNavigatorOptions: {
        topTabName: "follows",
      },
      isRootViewForTabName: "favorites",
      onlyShowInTabName: "favorites",
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/favorites/saves",
    name: "SavedArtworks",
    options: {
      topTabsNavigatorOptions: {
        topTabName: "saves",
      },
      isRootViewForTabName: "favorites",
      onlyShowInTabName: "favorites",
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/favorites/saves/:listID",
    name: "ArtworkList",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/user/:userID/collection/:collectionID",
    name: "SharedArtworkList",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/show/:showID",
    name: "Show",
  },
  {
    path: "/show/:showID/info",
    name: "ShowMoreInfo",
  },
  {
    path: "/shows-for-you",
    name: "ShowsForYou",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/similar-to-recently-viewed",
    name: "SimilarToRecentlyViewed",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/tag/:tagID",
    name: "Tag",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/unlisted-artworks-faq",
    name: "UnlistedArtworksFAQScreen",
    options: {
      screenOptions: {
        headerTitle: "Private Listings",
      },
    },
  },
  {
    path: "/user/conversations/:conversationID",
    name: "Conversation",
    options: {
      onlyShowInTabName: "inbox",
      screenOptions: {
        headerShown: false,
      },
    },
  },
  {
    path: "/orders/:orderID/details",
    name: "OrderDetail",
    options: {
      screenOptions: {
        headerTitle: "Order Details",
      },
    },
  },
  {
    path: "/user/purchases/:orderID",
    name: "OrderDetails",
    options: {
      screenOptions: {
        headerTitle: "Order Details",
      },
    },
  },
  {
    path: "/viewing-room/:viewingRoomID",
    name: "ViewingRoom",
  },
  {
    path: "/viewing-room/:viewingRoomID/artworks",
    name: "ViewingRoomArtworks",
  },
  {
    path: "/viewing-room/:viewingRoomID/:artwork_id",
    name: "ViewingRoomArtwork",
  },
  {
    path: "/viewing-rooms",
    name: "ViewingRooms",
    options: {
      screenOptions: {
        headerTitle: "Viewing Rooms",
      },
    },
  },
  {
    path: "/works-for-you",
    name: "WorksForYou",
  },
  webViewRoute({
    path: "/artists",
    screenOptions: {
      headerShown: false,
    },
  }),
  webViewRoute({
    path: "/galleries",
    screenOptions: {
      headerShown: false,
    },
  }),
  webViewRoute({
    path: "/auction-faq",
    config: {
      alwaysPresentModally: true,
    },
  }),
  webViewRoute({ path: "/buy-now-feature-faq" }),
  webViewRoute({ path: "/buyer-guarantee" }),
  webViewRoute({ path: "/categories" }),
  webViewRoute({
    path: "/conditions-of-sale",
    config: {
      alwaysPresentModally: true,
    },
  }),
  // “Your Year, Framed”: keeps its UTM tags, and fills the screen down to the tab bar
  webViewRoute({
    path: "/framed/:year",
    config: { ignoreBottomSafeArea: true },
    screenOptions: { headerShown: false },
    shouldKeepQueryString: true,
  }),
  webViewRoute({
    path: "/framed/:year/stories",
    config: { ignoreBottomSafeArea: true, alwaysPresentModally: true },
    screenOptions: { headerShown: false },
    shouldKeepQueryString: true,
  }),
  webViewRoute({ path: "/identity-verification-faq" }),
  webViewRoute({ path: "/meet-the-specialists" }),
  webViewRoute({
    path: "/orders/:orderID",
    config: {
      mimicBrowserBackButton: true,
      useRightCloseButton: true,
      alwaysPresentModally: true,
    },
  }),
  webViewRoute({ path: "/price-database" }),
  webViewRoute({
    path: "/privacy",
    config: {
      alwaysPresentModally: true,
    },
  }),
  webViewRoute({
    path: "/terms",
    config: {
      alwaysPresentModally: true,
    },
  }),
  webViewRoute({
    path: "/supplemental-cos",
    config: {
      alwaysPresentModally: true,
    },
  }),
  webViewRoute({ path: "/unsubscribe" }),

  // Every other route needs to go above
  {
    path: "/:slug",
    name: "VanityURLEntity",
    options: {
      screenOptions: {
        headerShown: false,
      },
    },
  },
  webViewRoute({
    path: "/*",
    screenOptions: {
      headerShown: false,
    },
  }),
])

export const liveDotArtsyRoutes = defineRoutes([
  Platform.OS === "ios"
    ? {
        path: "/*",
        name: "LiveAuction",
        options: {
          alwaysPresentModally: true,
          hidesBottomTabs: true,
          screenOptions: {
            gestureEnabled: false,
            headerShown: false,
          },
        },
        injectParams: (params) => ({ slug: params["*"] }),
      }
    : {
        path: "/*",
        name: "LiveAuctionWebView",
        options: {
          alwaysPresentModally: true,
          hidesBottomTabs: true,
          screenOptions: {
            gestureEnabled: false,
            headerShown: false,
          },
        },
        injectParams: (params) => ({
          url: unsafe__getEnvironment().predictionURL + "/" + params["*"],
        }),
      },
])

export const routes = compact([...artsyDotNetRoutes, ...liveDotArtsyRoutes])
