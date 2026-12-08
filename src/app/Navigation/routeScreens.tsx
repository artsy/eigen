import { artistArtworksQuery } from "app/Components/Artist/ArtistArtworks/ArtistArtworks"
import { ArtsyWebViewPage } from "app/Components/ArtsyWebView"
import { BidFlow } from "app/Components/Containers/BidFlow"
import { InboxScreen, InboxScreenQuery } from "app/Components/Containers/Inbox"
import { InquiryQueryRenderer } from "app/Components/Containers/Inquiry"
import { RegistrationFlow } from "app/Components/Containers/RegistrationFlow"
import {
  WorksForYouQueryRenderer,
  WorksForYouScreenQuery,
} from "app/Components/Containers/WorksForYou"
import { LiveAuctionView } from "app/NativeModules/LiveAuctionView"
import { About } from "app/Scenes/About/About"
import { activityContentQuery } from "app/Scenes/Activity/ActivityContent"
import {
  ActivityItemQuery,
  ActivityItemScreenQueryRenderer,
} from "app/Scenes/Activity/ActivityItemScreen"
import { ActivityScreen } from "app/Scenes/Activity/ActivityScreen"
import { activityHeaderQuery } from "app/Scenes/Activity/components/ActivityHeader"
import { ArtAssistant } from "app/Scenes/ArtAssistant/ArtAssistant"
import { ArticleScreen, articleScreenQuery } from "app/Scenes/Article/ArticleScreen"
import { ArticlesSlideShowScreen } from "app/Scenes/ArticleSlideShow/ArticleSlideShow"
import { ArticlesScreen, ArticlesScreenQuery } from "app/Scenes/Articles/Articles"
import { NewsScreen, NewsScreenQuery } from "app/Scenes/Articles/News/News"
import {
  ArtistQueryRenderer,
  ArtistScreenQuery,
  defaultArtistVariables,
} from "app/Scenes/Artist/Artist"
import {
  ArtistArticlesQueryRenderer,
  ArtistArticlesResultScreenQuery,
} from "app/Scenes/ArtistArticles/ArtistArticles"
import { ArtistCVQueryRenderer, ArtistCVScreenQuery } from "app/Scenes/ArtistCV/ArtistCV"
import {
  ArtistSeriesQueryRenderer,
  ArtistSeriesScreenQuery,
} from "app/Scenes/ArtistSeries/ArtistSeries"
import {
  ArtistSeriesFullArtistSeriesListQueryRenderer,
  ArtistSeriesFullArtistSeriesScreenQuery,
} from "app/Scenes/ArtistSeries/ArtistSeriesFullArtistSeriesList"
import {
  ArtistShowsQueryRenderer,
  ArtistShowsScreenQuery,
} from "app/Scenes/ArtistShows/ArtistShows"
import { ArtworkScreen, ArtworkScreenQuery } from "app/Scenes/Artwork/Artwork"
import {
  BrowseSimilarWorksQueryRenderer,
  BrowseSimilarWorksScreenQuery,
} from "app/Scenes/Artwork/Components/BrowseSimilarWorks/BrowseSimilarWorks"
import { CertificateOfAuthenticity } from "app/Scenes/Artwork/Components/CertificateAuthenticity"
import { UnlistedArtworksFAQScreen } from "app/Scenes/Artwork/Components/UnlistedArtworksFAQScreen"
import {
  ArtworkAttributionClassFAQQueryRenderer,
  ArtworkAttributionClassFAQScreenQuery,
} from "app/Scenes/ArtworkAttributionClassFAQ/ArtworkAttributionClassFAQ"
import {
  ArtworkListScreen,
  ArtworkListScreenQuery,
  artworkListVariables,
} from "app/Scenes/ArtworkList/ArtworkList"
import {
  SharedArtworkListScreen,
  SharedArtworkListScreenQuery,
} from "app/Scenes/ArtworkList/SharedArtworkList"
import { artworkListsQuery } from "app/Scenes/ArtworkLists/ArtworkLists"
import {
  ARTWORK_MEDIUM_QUERY,
  ArtworkMediumQueryRenderer,
} from "app/Scenes/ArtworkMedium/ArtworkMedium"
import { ArtworkRecommendationsScreen } from "app/Scenes/ArtworkRecommendations/ArtworkRecommendations"
import { AuctionBuyersPremiumQueryRenderer } from "app/Scenes/AuctionBuyersPremium/AuctionBuyersPremium"
import {
  AuctionResultQueryRenderer,
  AuctionResultScreenQuery,
} from "app/Scenes/AuctionResult/AuctionResult"
import {
  AuctionResultsForArtistsYouFollowPrefetchQuery,
  AuctionResultsForArtistsYouFollowQueryRenderer,
} from "app/Scenes/AuctionResults/AuctionResultsForArtistsYouFollow"
import { AuctionsOverviewScreen } from "app/Scenes/AuctionsOverview/AuctionsOverview"
import { CityGuide } from "app/Scenes/CityGuide/CityGuide"
import { CityGuideNew } from "app/Scenes/CityGuide/CityGuideNew"
import { CityArticlesScreen } from "app/Scenes/CityGuide/Screens/CityArticles"
import { CityCuratedGuidesScreen } from "app/Scenes/CityGuide/Screens/CityCuratedGuides"
import { CityEventListScreen } from "app/Scenes/CityGuide/Screens/CityEventList/CityEventListScreen"
import {
  CityFairListQueryRenderer,
  CityFairListScreenQuery,
} from "app/Scenes/CityGuide/Screens/CityFairList"
import {
  CityItinerariesScreenQuery,
  CityItinerariesScreenQueryRenderer,
} from "app/Scenes/CityGuide/Screens/CityItineraries"
import {
  CitySavedListQueryRenderer,
  CitySavedListScreenQuery,
} from "app/Scenes/CityGuide/Screens/CitySavedList"
import {
  CitySectionListQueryRenderer,
  CitySectionListScreenQuery,
} from "app/Scenes/CityGuide/Screens/CitySectionList"
import { CustomStopScreen } from "app/Scenes/CityGuide/Screens/CustomStop/CustomStopScreen"
import { ItineraryScreen } from "app/Scenes/CityGuide/Screens/Itinerary/ItineraryScreen"
import { Collect, collectQuery, prepareCollectVariables } from "app/Scenes/Collect/Collect"
import { CollectionScreen, CollectionScreenQuery } from "app/Scenes/Collection/Collection"
import { CollectionFullFeaturedArtistListScreen } from "app/Scenes/Collection/Components/FullFeaturedArtistList"
import { CollectionsByCategory } from "app/Scenes/CollectionsByCategory/CollectionsByCategory"
import { collectionsByCategoryQuery } from "app/Scenes/CollectionsByCategory/Components/CollectionsByCategoryBody"
import { CompleteMyProfile } from "app/Scenes/CompleteMyProfile/CompleteMyProfile"
import { fairExhibitorsQuery } from "app/Scenes/Fair/Components/FairExhibitors"
import { FairScreen, FairScreenQuery } from "app/Scenes/Fair/Fair"
import {
  FairAllFollowedArtistsQueryRenderer,
  FairAllFollowedArtistsScreenQuery,
} from "app/Scenes/Fair/FairAllFollowedArtists"
import { FairArticlesQueryRenderer } from "app/Scenes/Fair/FairArticles"
import { FaireMoreInfoScreenQuery, FairMoreInfoQueryRenderer } from "app/Scenes/Fair/FairMoreInfo"
import { fairOverviewQuery } from "app/Scenes/Fair/FairOverview"
import { FeaturedFairsScreen, featuredFairsScreenQuery } from "app/Scenes/Fair/FeaturedFairsScreen"
import { Favorites } from "app/Scenes/Favorites/Favorites"
import { FeatureQueryRenderer, FeatureScreenQuery } from "app/Scenes/Feature/Feature"
import { GalleriesForYouScreen } from "app/Scenes/GalleriesForYou/GalleriesForYouScreen"
import { GeneQueryRenderer, GeneScreenQuery } from "app/Scenes/Gene/Gene"
import { HTMLTest } from "app/Scenes/HTMLTest/HTMLTest"
import { HomeViewScreen, homeViewScreenQuery } from "app/Scenes/HomeView/HomeView"
import {
  HOME_SECTION_SCREEN_QUERY,
  HomeViewSectionScreenQueryRenderer,
} from "app/Scenes/HomeViewSectionScreen/HomeViewSectionScreen"
import {
  MakeOfferModalQueryRenderer,
  MakeOfferModalScreenQuery,
} from "app/Scenes/Inbox/Components/Conversations/MakeOfferModal"
import {
  PurchaseModalQueryRenderer,
  PurchaseModalScreenQuery,
} from "app/Scenes/Inbox/Components/Conversations/PurchaseModal"
import {
  ConversationQueryRenderer,
  ConversationScreenQuery,
} from "app/Scenes/Inbox/Screens/Conversation"
import {
  ConversationDetailsQueryRenderer,
  ConversationDetailsScreenQuery,
} from "app/Scenes/Inbox/Screens/ConversationDetails"
import {
  infiniteDiscoveryQuery,
  InfiniteDiscoveryQueryRenderer,
  infiniteDiscoveryVariables,
} from "app/Scenes/InfiniteDiscovery/InfiniteDiscoveryQueryRenderer"
import { Lens } from "app/Scenes/Lens/Lens"
import { MyAccountQueryRenderer, MyAccountScreenQuery } from "app/Scenes/MyAccount/MyAccount"
import { MyAccountDeleteAccountQueryRenderer } from "app/Scenes/MyAccount/MyAccountDeleteAccount"
import { MyAccountEditEmailQueryRenderer } from "app/Scenes/MyAccount/MyAccountEditEmail"
import { MyAccountEditPassword } from "app/Scenes/MyAccount/MyAccountEditPassword"
import { MyAccountEditPhoneQueryRenderer } from "app/Scenes/MyAccount/MyAccountEditPhone"
import {
  myAccountEditPriceRangeQuery,
  MyAccountEditPriceRangeQueryRenderer,
} from "app/Scenes/MyAccount/MyAccountEditPriceRange"
import { MyCollectionQueryRenderer } from "app/Scenes/MyCollection/MyCollection"
import { myCollectionArtworksQuery } from "app/Scenes/MyCollection/MyCollectionArtworks"
import { AddMyCollectionArtist } from "app/Scenes/MyCollection/Screens/Artist/AddMyCollectionArtist"
import {
  MyCollectionArtworkScreen,
  MyCollectionArtworkScreenQuery,
} from "app/Scenes/MyCollection/Screens/Artwork/MyCollectionArtwork"
import { MyCollectionArtworkAdd } from "app/Scenes/MyCollection/Screens/ArtworkForm/MyCollectionArtworkForm"
import { MyCollectionArtworkEditQueryRenderer } from "app/Scenes/MyCollection/Screens/ArtworkForm/Screens/MyCollectionArtworkEdit"
import { MyCollectionCollectedArtistsPrivacyQueryRenderer } from "app/Scenes/MyCollection/Screens/CollectedArtistsPrivacy/MyCollectionCollectedArtistsPrivacy"
import { AuctionResultsForArtistsYouCollect } from "app/Scenes/MyCollection/Screens/Insights/AuctionResultsForArtistsYouCollect"
import { CareerHighlightsBigCardsSwiper } from "app/Scenes/MyCollection/Screens/Insights/CareerHighlightsBigCardsSwiper"
import { MedianSalePriceAtAuction } from "app/Scenes/MyCollection/Screens/Insights/MedianSalePriceAtAuction"
import { MyCollectionAddCollectedArtistsScreen } from "app/Scenes/MyCollection/Screens/MyCollectionAddCollectedArtists/MyCollectionAddCollectedArtists"
import { MyCollectionListingQueryRenderer } from "app/Scenes/MyCollection/Screens/MyCollectionListing/MyCollectionListing"
import { UserAccountHeaderScreenQuery } from "app/Scenes/MyProfile/Components/UserAccountHeader/UserAccountHeader"
import { DarkModeSettings } from "app/Scenes/MyProfile/DarkModeSettings"
import {
  MyProfileEditFormScreen,
  MyProfileEditFormScreenQuery,
} from "app/Scenes/MyProfile/MyProfileEditForm"
import {
  myProfilePaymentQueryDefaultVariables,
  MyProfilePaymentQueryRenderer,
  MyProfilePaymentScreenQuery,
} from "app/Scenes/MyProfile/MyProfilePayment"
import { MyProfilePaymentNewCreditCard } from "app/Scenes/MyProfile/MyProfilePaymentNewCreditCard"
import { MyProfilePrivacy } from "app/Scenes/MyProfile/MyProfilePrivacy"
import { MyProfilePushNotificationsQueryRenderer } from "app/Scenes/MyProfile/MyProfilePushNotifications"
import { MyProfileSettings } from "app/Scenes/MyProfile/MyProfileSettings"
import { MyProfileTermsAndConditions } from "app/Scenes/MyProfile/MyProfileTermsAndConditions"
import { NewWorksForYouQueryRenderer } from "app/Scenes/NewWorksForYou/NewWorksForYou"
import { NewWorksFromGalleriesYouFollowScreenQuery } from "app/Scenes/NewWorksFromGalleriesYouFollow/Components/NewWorksFromGalleriesYouFollow"
import { NewWorksFromGalleriesYouFollowScreen } from "app/Scenes/NewWorksFromGalleriesYouFollow/NewWorksFromGalleriesYouFollow"
import { OrderDetailsQR } from "app/Scenes/OrderHistory/OrderDetails/OrderDetails"
import { OrderHistoryQueryRender } from "app/Scenes/OrderHistory/OrderHistory"
import { PartnerQueryRenderer, PartnerScreenQuery } from "app/Scenes/Partner/Partner"
import {
  PartnerLocationsQueryRenderer,
  PartnerLocationsScreenQuery,
} from "app/Scenes/Partner/Screens/PartnerLocations"
import { PartnerOfferContainer } from "app/Scenes/PartnerOffer/PartnerOfferContainer"
import { PriceDatabase } from "app/Scenes/PriceDatabase/PriceDatabase"
import { PrivacyRequest } from "app/Scenes/PrivacyRequest/PrivacyRequest"
import { RecentlyViewedScreenQuery } from "app/Scenes/RecentlyViewed/Components/RecentlyViewedArtworks"
import { RecentlyViewedScreen } from "app/Scenes/RecentlyViewed/RecentlyViewed"
import { RecommendedAuctionLotsQueryRenderer } from "app/Scenes/RecommendedAuctionLots/RecommendedAuctionLots"
import { SaleQueryRenderer, SaleScreenQuery } from "app/Scenes/Sale/Sale"
import { SaleInfoQueryRenderer } from "app/Scenes/SaleInfo/SaleInfo"
import { SalesActiveBidsScreenQuery } from "app/Scenes/Sales/Components/SalesActiveBids"
import { SalesAuctionsOverviewScreenQuery } from "app/Scenes/Sales/Components/SalesAuctionsOverview"
import { SalesLatestAuctionResultsScreenQuery } from "app/Scenes/Sales/Components/SalesLatestAuctionResults"
import { SalesScreen } from "app/Scenes/Sales/Sales"
import { SavedArtworks } from "app/Scenes/SavedArtworks/SavedArtworks"
import { AlertArtworks } from "app/Scenes/SavedSearchAlert/AlertArtworks"
import {
  EditSavedSearchAlertDetailsScreenQuery,
  EditSavedSearchAlertQueryRenderer,
} from "app/Scenes/SavedSearchAlert/EditSavedSearchAlert"
import { SavedSearchAlertScreenQuery } from "app/Scenes/SavedSearchAlert/SavedSearchAlert"
import { SavedSearchAlertsListQueryRenderer } from "app/Scenes/SavedSearchAlertsList/SavedSearchAlertsList"
import {
  searchQueryDefaultVariables,
  SearchScreen,
  SearchScreenQuery,
} from "app/Scenes/Search/Search"
import { discoverSomethingNewQuery } from "app/Scenes/Search/components/DiscoverSomethingNew/DiscoverSomethingNew"
import { exploreByCategoryQuery } from "app/Scenes/Search/components/ExploreByCategory/ExploreByCategory"
import { Sell } from "app/Scenes/Sell/Sell"
import {
  ShowMoreInfoQueryRenderer,
  ShowMoreInfoScreenQuery,
} from "app/Scenes/Show/Screens/ShowMoreInfo"
import { ShowQueryRenderer, ShowScreenQuery } from "app/Scenes/Show/Show"
import { ShowsForYouScreen } from "app/Scenes/Shows/ShowsForYou"
import { SimilarArtworksScreen } from "app/Scenes/SimilarArtworks/SimilarArtworks"
import {
  SimilarToRecentlyViewedScreen,
  SimilarToRecentlyViewedScreenQuery,
} from "app/Scenes/SimilarToRecentlyViewed/SimilarToRecentlyViewed"
import { TagQueryRenderer, TagScreenQuery } from "app/Scenes/Tag/Tag"
import {
  VanityURLEntityRenderer,
  VanityURLEntityScreenQuery,
} from "app/Scenes/VanityURL/VanityURLEntity"
import {
  ViewingRoomQueryRenderer,
  ViewingRoomScreenQuery,
} from "app/Scenes/ViewingRoom/ViewingRoom"
import {
  ViewingRoomArtworkScreen,
  ViewingRoomArtworkScreenQuery,
} from "app/Scenes/ViewingRoom/ViewingRoomArtwork"
import {
  ViewingRoomArtworksQueryRenderer,
  ViewingRoomArtworksScreenQuery,
} from "app/Scenes/ViewingRoom/ViewingRoomArtworks"
import {
  ViewingRoomsListScreen,
  viewingRoomsListScreenQuery,
} from "app/Scenes/ViewingRoom/ViewingRoomsList"
import { DevMenu } from "app/system/devTools/DevMenu/DevMenu"
import type { AppModule, ModuleDescriptor } from "app/Navigation/routes"

type RouteScreen = Pick<ModuleDescriptor, "Component" | "queries" | "prepareVariables">
export type RouteScreens = Record<AppModule, RouteScreen>

/**
 * The screen each module opens, and the queries to prefetch for it.
 * Kept apart from the route table in `routes.tsx` so that matching a URL or calling `navigate`
 * does not import every screen in the app (see the comment there).
 */
export const routeScreens: RouteScreens = {
  Home: {
    Component: HomeViewScreen,
    queries: [homeViewScreenQuery],
  },
  About: {
    Component: About,
  },
  Activity: {
    Component: ActivityScreen,
    queries: [activityHeaderQuery, activityContentQuery],
  },
  ActivityItem: {
    Component: ActivityItemScreenQueryRenderer,
    queries: [ActivityItemQuery],
  },
  ArtAssistant: {
    Component: ArtAssistant,
  },
  Article: {
    Component: ArticleScreen,
    queries: [articleScreenQuery],
  },
  ArticleSlideShow: {
    Component: ArticlesSlideShowScreen,
  },
  Articles: {
    Component: ArticlesScreen,
    queries: [ArticlesScreenQuery],
  },
  ArtistSeries: {
    Component: ArtistSeriesQueryRenderer,
    queries: [ArtistSeriesScreenQuery],
  },
  Artist: {
    Component: ArtistQueryRenderer,
    queries: [ArtistScreenQuery, artistArtworksQuery],
    prepareVariables: [({ artistID }) => ({ artistID, ...defaultArtistVariables })],
  },
  ArtistArticles: {
    Component: ArtistArticlesQueryRenderer,
    queries: [ArtistArticlesResultScreenQuery],
  },
  FullArtistSeriesList: {
    Component: ArtistSeriesFullArtistSeriesListQueryRenderer,
    queries: [ArtistSeriesFullArtistSeriesScreenQuery],
  },
  AuctionResult: {
    Component: AuctionResultQueryRenderer,
    queries: [AuctionResultScreenQuery],
  },
  ArtistShows: {
    Component: ArtistShowsQueryRenderer,
    queries: [ArtistShowsScreenQuery],
  },
  ArtistCV: {
    Component: ArtistCVQueryRenderer,
    queries: [ArtistCVScreenQuery],
  },
  ArtworkCertificateAuthenticity: {
    Component: CertificateOfAuthenticity,
  },
  ArtworkAttributionClassFAQ: {
    Component: ArtworkAttributionClassFAQQueryRenderer,
    queries: [ArtworkAttributionClassFAQScreenQuery],
  },
  ArtworkList: {
    Component: ArtworkListScreen,
    queries: [ArtworkListScreenQuery],
    prepareVariables: [({ listID }) => ({ listID, ...artworkListVariables })],
  },
  ArtworkRecommendations: {
    Component: ArtworkRecommendationsScreen,
  },
  Artwork: {
    Component: ArtworkScreen,
    queries: [ArtworkScreenQuery],
  },
  ArtworkMedium: {
    Component: ArtworkMediumQueryRenderer,
    queries: [ARTWORK_MEDIUM_QUERY],
  },
  BrowseSimilarWorks: {
    Component: BrowseSimilarWorksQueryRenderer,
    queries: [BrowseSimilarWorksScreenQuery],
  },
  SimilarArtworks: {
    Component: SimilarArtworksScreen,
  },
  AuctionRegistration: {
    Component: RegistrationFlow,
  },
  AuctionResultsForArtistsYouCollect: {
    Component: AuctionResultsForArtistsYouCollect,
  },
  AuctionResultsForArtistsYouFollow: {
    Component: AuctionResultsForArtistsYouFollowQueryRenderer,
    queries: [AuctionResultsForArtistsYouFollowPrefetchQuery],
  },
  Auction: {
    Component: SaleQueryRenderer,
    queries: [SaleScreenQuery],
    prepareVariables: [({ saleID }) => ({ saleID, saleSlug: saleID })],
  },
  AuctionBidArtwork: {
    Component: BidFlow,
  },
  AuctionBuyersPremium: {
    Component: AuctionBuyersPremiumQueryRenderer,
  },
  AuctionInfo: {
    Component: SaleInfoQueryRenderer,
  },
  Auctions: {
    Component: SalesScreen,
    queries: [
      SalesActiveBidsScreenQuery,
      // TODO: Prefetch SalesRecommendedAuctionLotsScreenQuery once its variable no longer
      // depends on an experiment-specific value.
      SalesLatestAuctionResultsScreenQuery,
      SalesAuctionsOverviewScreenQuery,
    ],
  },
  RecommendedAuctionLots: {
    Component: RecommendedAuctionLotsQueryRenderer,
  },
  AuctionsOverview: {
    Component: AuctionsOverviewScreen,
    queries: [SalesAuctionsOverviewScreenQuery],
  },
  CityFairList: {
    Component: CityFairListQueryRenderer,
    queries: [CityFairListScreenQuery],
  },
  CitySavedList: {
    Component: CitySavedListQueryRenderer,
    queries: [CitySavedListScreenQuery],
  },
  CitySectionList: {
    Component: CitySectionListQueryRenderer,
    queries: [CitySectionListScreenQuery],
  },
  Collect: {
    Component: Collect,
    queries: [collectQuery],
    prepareVariables: [(props) => prepareCollectVariables(props)],
  },
  CollectionsByCategory: {
    Component: CollectionsByCategory,
    queries: [collectionsByCategoryQuery],
  },
  Collection: {
    Component: CollectionScreen,
    queries: [CollectionScreenQuery],
  },
  FullFeaturedArtistList: {
    Component: CollectionFullFeaturedArtistListScreen,
  },
  Conversation: {
    Component: ConversationQueryRenderer,
    queries: [ConversationScreenQuery],
  },
  ConversationDetails: {
    Component: ConversationDetailsQueryRenderer,
    queries: [ConversationDetailsScreenQuery],
  },
  Lens: {
    Component: Lens,
  },
  DevMenu: {
    Component: DevMenu,
  },
  HTMLTest: {
    Component: HTMLTest,
  },
  Fair: {
    Component: FairScreen,
    queries: [FairScreenQuery, fairOverviewQuery, fairExhibitorsQuery],
    prepareVariables: [({ fairID }) => ({ fairID })],
  },
  FairArticles: {
    Component: FairArticlesQueryRenderer,
  },
  FairAllFollowedArtists: {
    Component: FairAllFollowedArtistsQueryRenderer,
    queries: [FairAllFollowedArtistsScreenQuery],
  },
  FairMoreInfo: {
    Component: FairMoreInfoQueryRenderer,
    queries: [FaireMoreInfoScreenQuery],
  },
  "Featured Fairs": {
    Component: FeaturedFairsScreen,
    queries: [featuredFairsScreenQuery],
  },
  Feature: {
    Component: FeatureQueryRenderer,
    queries: [FeatureScreenQuery],
  },
  GalleriesForYou: {
    Component: GalleriesForYouScreen,
  },
  Gene: {
    Component: GeneQueryRenderer,
    queries: [GeneScreenQuery],
  },
  HomeViewSectionScreen: {
    Component: HomeViewSectionScreenQueryRenderer,
    queries: [HOME_SECTION_SCREEN_QUERY],
  },
  HomeViewSectionScreenModal: {
    Component: HomeViewSectionScreenQueryRenderer,
    queries: [HOME_SECTION_SCREEN_QUERY],
  },
  Inbox: {
    Component: InboxScreen,
    queries: [InboxScreenQuery],
  },
  InfiniteDiscovery: {
    Component: InfiniteDiscoveryQueryRenderer,
    queries: [infiniteDiscoveryQuery],
    prepareVariables: [() => infiniteDiscoveryVariables],
  },
  Inquiry: {
    Component: InquiryQueryRenderer,
  },
  LocalDiscovery: {
    Component: CityGuide,
  },
  CityGuide: {
    Component: CityGuideNew,
  },
  CityGuideItinerary: {
    Component: ItineraryScreen,
  },
  CityGuideCustomStop: {
    Component: CustomStopScreen,
  },
  CityItineraries: {
    Component: CityItinerariesScreenQueryRenderer,
    queries: [CityItinerariesScreenQuery],
  },
  CityEventList: {
    Component: CityEventListScreen,
  },
  CityCuratedGuides: {
    Component: CityCuratedGuidesScreen,
  },
  CityArticles: {
    Component: CityArticlesScreen,
  },
  MakeOfferModal: {
    Component: MakeOfferModalQueryRenderer,
    queries: [MakeOfferModalScreenQuery],
  },
  MyAccount: {
    Component: MyAccountQueryRenderer,
    queries: [MyAccountScreenQuery],
  },
  DarkModeSettings: {
    Component: DarkModeSettings,
  },
  MyAccountDeleteAccount: {
    Component: MyAccountDeleteAccountQueryRenderer,
  },
  MyAccountEditEmail: {
    Component: MyAccountEditEmailQueryRenderer,
  },
  MyAccountEditPassword: {
    Component: MyAccountEditPassword,
  },
  MyAccountEditPhone: {
    Component: MyAccountEditPhoneQueryRenderer,
  },
  MyAccountEditPriceRange: {
    Component: MyAccountEditPriceRangeQueryRenderer,
    queries: [myAccountEditPriceRangeQuery],
  },
  MyCollection: {
    Component: MyCollectionQueryRenderer,
    queries: [myCollectionArtworksQuery],
  },
  AddMyCollectionArtist: {
    Component: AddMyCollectionArtist,
  },
  MyCollectionArtwork: {
    Component: MyCollectionArtworkScreen,
    prepareVariables: [
      ({ artworkId, artistInternalID, medium }) => ({
        artworkId,
        artistInternalID,
        medium,
      }),
    ],
    queries: [MyCollectionArtworkScreenQuery],
  },
  MyCollectionArtworkEdit: {
    Component: MyCollectionArtworkEditQueryRenderer,
  },
  MyCollectionArtworkAdd: {
    Component: MyCollectionArtworkAdd,
  },
  MyCollectionAddCollectedArtists: {
    Component: MyCollectionAddCollectedArtistsScreen,
  },
  Sell: {
    Component: Sell,
  },
  MyCollectionListing: {
    Component: MyCollectionListingQueryRenderer,
  },
  CareerHighlightsBigCardsSwiper: {
    Component: CareerHighlightsBigCardsSwiper,
  },
  MedianSalePriceAtAuction: {
    Component: MedianSalePriceAtAuction,
  },
  MyCollectionCollectedArtistsPrivacy: {
    Component: MyCollectionCollectedArtistsPrivacyQueryRenderer,
  },
  CompleteMyProfile: {
    Component: CompleteMyProfile,
  },
  MyProfile: {
    Component: MyProfileSettings,
    queries: [UserAccountHeaderScreenQuery],
  },
  MyProfileEditForm: {
    Component: MyProfileEditFormScreen,
    queries: [MyProfileEditFormScreenQuery],
  },
  MyProfilePayment: {
    Component: MyProfilePaymentQueryRenderer,
    prepareVariables: [() => myProfilePaymentQueryDefaultVariables],
    queries: [MyProfilePaymentScreenQuery],
  },
  MyProfilePaymentNewCreditCard: {
    Component: MyProfilePaymentNewCreditCard,
  },
  MyProfilePushNotifications: {
    Component: MyProfilePushNotificationsQueryRenderer,
  },
  MyProfilePrivacy: {
    Component: MyProfilePrivacy,
  },
  MyProfileTermsAndConditions: {
    Component: MyProfileTermsAndConditions,
  },
  News: {
    Component: NewsScreen,
    queries: [NewsScreenQuery],
  },
  NewWorksForYou: {
    Component: NewWorksForYouQueryRenderer,
  },
  NewWorksFromGalleriesYouFollow: {
    Component: NewWorksFromGalleriesYouFollowScreen,
    queries: [NewWorksFromGalleriesYouFollowScreenQuery],
  },
  OrderHistory: {
    Component: OrderHistoryQueryRender,
  },
  PartnerLocations: {
    Component: PartnerLocationsQueryRenderer,
    queries: [PartnerLocationsScreenQuery],
  },
  PartnerOfferContainer: {
    Component: PartnerOfferContainer,
  },
  Partner: {
    Component: PartnerQueryRenderer,
    queries: [PartnerScreenQuery],
  },
  PriceDatabase: {
    Component: PriceDatabase,
  },
  PrivacyRequest: {
    Component: PrivacyRequest,
  },
  PurchaseModal: {
    Component: PurchaseModalQueryRenderer,
    queries: [PurchaseModalScreenQuery],
  },
  RecentlyViewed: {
    Component: RecentlyViewedScreen,
    queries: [RecentlyViewedScreenQuery],
  },
  Search: {
    Component: SearchScreen,
    queries: [SearchScreenQuery, exploreByCategoryQuery, discoverSomethingNewQuery],
    prepareVariables: [() => searchQueryDefaultVariables],
  },
  Favorites: {
    Component: Favorites,
  },
  SavedSearchAlertsList: {
    Component: SavedSearchAlertsListQueryRenderer,
  },
  EditSavedSearchAlert: {
    Component: EditSavedSearchAlertQueryRenderer,
    queries: [SavedSearchAlertScreenQuery, EditSavedSearchAlertDetailsScreenQuery],
  },
  AlertArtworks: {
    Component: AlertArtworks,
  },
  FollowedArtists: {
    Component: SavedArtworks,
    queries: [artworkListsQuery],
    prepareVariables: [() => artworkListVariables],
  },
  SavedArtworks: {
    Component: SavedArtworks,
    queries: [artworkListsQuery],
    prepareVariables: [() => artworkListVariables],
  },
  SharedArtworkList: {
    Component: SharedArtworkListScreen,
    queries: [SharedArtworkListScreenQuery],
    prepareVariables: [
      ({ userID, collectionID }) => ({ userID, collectionID, ...artworkListVariables }),
    ],
  },
  Show: {
    Component: ShowQueryRenderer,
    queries: [ShowScreenQuery],
  },
  ShowMoreInfo: {
    Component: ShowMoreInfoQueryRenderer,
    queries: [ShowMoreInfoScreenQuery],
  },
  ShowsForYou: {
    Component: ShowsForYouScreen,
    //Not prefetching the query for now because it's dependent on the user's location.
    queries: [],
  },
  SimilarToRecentlyViewed: {
    Component: SimilarToRecentlyViewedScreen,
    queries: [SimilarToRecentlyViewedScreenQuery],
  },
  Tag: {
    Component: TagQueryRenderer,
    queries: [TagScreenQuery],
  },
  UnlistedArtworksFAQScreen: {
    Component: UnlistedArtworksFAQScreen,
  },
  OrderDetail: {
    Component: OrderDetailsQR,
  },
  OrderDetails: {
    Component: OrderDetailsQR,
  },
  ViewingRoom: {
    Component: ViewingRoomQueryRenderer,
    queries: [ViewingRoomScreenQuery],
  },
  ViewingRoomArtworks: {
    Component: ViewingRoomArtworksQueryRenderer,
    queries: [ViewingRoomArtworksScreenQuery],
  },
  ViewingRoomArtwork: {
    Component: ViewingRoomArtworkScreen,
    queries: [ViewingRoomArtworkScreenQuery],
  },
  ViewingRooms: {
    Component: ViewingRoomsListScreen,
    queries: [viewingRoomsListScreenQuery],
  },
  WorksForYou: {
    Component: WorksForYouQueryRenderer,
    queries: [WorksForYouScreenQuery],
  },
  VanityURLEntity: {
    Component: VanityURLEntityRenderer,
    queries: [VanityURLEntityScreenQuery],
  },
  LiveAuction: {
    Component: LiveAuctionView,
  },
  LiveAuctionWebView: {
    Component: ArtsyWebViewPage,
  },
  ReactWebView: {
    Component: ArtsyWebViewPage,
  },
  ModalWebView: {
    Component: ArtsyWebViewPage,
  },
}
