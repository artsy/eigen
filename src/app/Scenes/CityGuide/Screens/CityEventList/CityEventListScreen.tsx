import { ActionType, ContextModule, OwnerType } from "@artsy/cohesion"
import { FilterIcon } from "@artsy/icons/native"
import {
  Button,
  Flex,
  Screen,
  SimpleMessage,
  Text,
  Touchable,
  useColor,
} from "@artsy/palette-mobile"
import { CityEventListScreenQuery } from "__generated__/CityEventListScreenQuery.graphql"
import { CityGuideFair_fair$key } from "__generated__/CityGuideFair_fair.graphql"
import { CityGuideShow_show$key } from "__generated__/CityGuideShow_show.graphql"
import { LoadFailureView } from "app/Components/LoadFailureView"
import { SearchInput } from "app/Components/SearchInput"
import { ICON_HIT_SLOP } from "app/Components/constants"
import { AddToItineraryProvider } from "app/Scenes/CityGuide/Components/AddToItinerarySheet/AddToItineraryProvider"
import {
  CityEventRowContext,
  renderFairRow,
  renderShowRow,
} from "app/Scenes/CityGuide/Components/CityEventRows"
import { CityEventSectionHeader } from "app/Scenes/CityGuide/Components/CityEventSectionHeader"
import { CityShowsFilterSheet } from "app/Scenes/CityGuide/Components/CityShowsFilterSheet"
import { MapView } from "app/Scenes/CityGuide/Components/Map/MapView"
import {
  countActiveShowsFilters,
  defaultShowsFilters,
  ShowsFilters,
} from "app/Scenes/CityGuide/Screens/CityEventList/utils/cityEventListFilters"
import {
  CityEventListItem,
  toCityEventListItems,
} from "app/Scenes/CityGuide/Screens/CityEventList/utils/cityEventListItems"
import { filterShowsByKeyword } from "app/Scenes/CityGuide/Screens/CityEventList/utils/filterShowsByKeyword"
import { useShowsForYou } from "app/Scenes/CityGuide/hooks/useShowsForYou"
import { cityGuideFairFragment } from "app/Scenes/CityGuide/utils/CityGuideFair"
import { cityGuideShowFragment } from "app/Scenes/CityGuide/utils/CityGuideShow"
import {
  CityEventSectionKey,
  parseCityEventSection,
} from "app/Scenes/CityGuide/utils/cityEventSectionKey"
import {
  CityEventSection,
  groupByNeighborhood,
  groupByOpeningWeek,
} from "app/Scenes/CityGuide/utils/cityEventSections"
import { fairsToMapSections } from "app/Scenes/CityGuide/utils/fairsToMapSections"
import { showsToMapSections } from "app/Scenes/CityGuide/utils/showsToMapSections"
import { goBack } from "app/system/navigation/navigate"
import { extractNodes } from "app/utils/extractNodes"
import { useBackHandler } from "app/utils/hooks/useBackHandler"
import { useFeatureFlag } from "app/utils/hooks/useFeatureFlag"
import { SpinnerFallback, withSuspense } from "app/utils/hooks/withSuspense"
import { ProvideScreenTrackingWithCohesionSchema, Schema } from "app/utils/track"
import { screen } from "app/utils/track/helpers"
import { DateTime } from "luxon"
import { MotiView } from "moti"
import { useCallback, useEffect, useMemo, useState, useTransition } from "react"
import { KeyboardController } from "react-native-keyboard-controller"
import { graphql, useFragment, useLazyLoadQuery } from "react-relay"
import { useTracking } from "react-tracking"
import type { Fair, Show } from "app/Scenes/CityGuide/utils/types"

const PAGE_SIZE = 100

const TITLES: Record<CityEventSectionKey, string> = {
  fairs: "Current Fairs",
  shows: "Current Shows",
  opening: "Opening Soon",
}

interface Props {
  citySlug: string
  /** Raw route parameter. Parsed, never trusted: a deep link can carry any string. */
  section: string
}

type Event = Show | Fair

const CityEventList: React.FC<Props> = ({ citySlug, section: rawSection }) => {
  const color = useColor()
  const section = parseCityEventSection(rawSection)
  const { trackEvent } = useTracking<Schema.PageView>()
  const showsForYou = useShowsForYou()
  const enableShowsSearch = useFeatureFlag("AREnableCityGuideShowsSearch")
  const searchEnabled = enableShowsSearch && section === "shows"
  const defaultFilters = useMemo(() => defaultShowsFilters(showsForYou), [showsForYou])
  // `filters` is what the sheet shows and updates immediately; `queryFilters` is what the query
  // runs with, committed in a transition so a refetch keeps the current list (and the open
  // sheet) on screen instead of swapping the whole screen for the suspense fallback.
  const [filters, setFilters] = useState<ShowsFilters>(defaultFilters)
  const [queryFilters, setQueryFilters] = useState<ShowsFilters>(defaultFilters)
  const [isRefetching, startTransition] = useTransition()
  const changeFilters = useCallback((next: ShowsFilters) => {
    setFilters(next)
    startTransition(() => setQueryFilters(next))
  }, [])
  const [isFilterSheetVisible, setIsFilterSheetVisible] = useState(false)
  // Ranking and the filters only apply to the current shows section; "Opening Soon" keeps its
  // own status and date order.
  const forYou = section === "shows" && showsForYou && queryFilters.sort === "FOR_YOU"

  const data = useLazyLoadQuery<CityEventListScreenQuery>(Query, {
    citySlug,
    includeFairs: section === "fairs",
    includeShows: section !== "fairs",
    showStatus: section === "opening" ? "UPCOMING" : "RUNNING",
    sort:
      section === "shows" && queryFilters.sort !== "FOR_YOU" ? queryFilters.sort : "START_AT_ASC",
    forYou,
  })

  const [collapsedSectionIds, setCollapsedSectionIds] = useState<Set<string>>(new Set())
  const [isMapView, setIsMapView] = useState(false)
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null)
  const [keyword, setKeyword] = useState("")
  const { trackEvent: trackEntity } = useTracking<Schema.Entity>()
  const { trackEvent: trackCohesionEvent } = useTracking()

  // Android's hardware back has to agree with the on-screen one, or the two disagree about
  // whether the map is a mode or a screen. Returning false lets it pop as usual.
  useBackHandler(
    useCallback(() => {
      if (isMapView) {
        setIsMapView(false)
        return true
      }

      return false
    }, [isMapView])
  )

  const cityName = data.city?.name ?? ""

  const fairs = useFragment<CityGuideFair_fair$key>(
    cityGuideFairFragment,
    extractNodes(data.city?.fairsConnection)
  )
  const allShows = useFragment<CityGuideShow_show$key>(
    cityGuideShowFragment,
    extractNodes(data.city?.showsConnection)
  )
  const activeFiltersCount = countActiveShowsFilters(filters, defaultFilters)
  const isSearching = searchEnabled && keyword.trim().length > 0
  // Client-side only: narrows the shows the query already returned.
  const shows = useMemo(
    () => (isSearching ? filterShowsByKeyword(allShows, keyword) : allShows),
    [allShows, isSearching, keyword]
  )

  const totalCount =
    (section === "fairs"
      ? data.city?.fairsConnection?.totalCount
      : data.city?.showsConnection?.totalCount) ?? 0

  const neighborhoods = data.city?.neighborhoods

  const sections: CityEventSection<Event>[] = useMemo(() => {
    if (section === "fairs") {
      return groupByNeighborhood<Fair>(fairs, neighborhoods ?? [], cityName)
    }

    if (section === "opening") {
      return groupByOpeningWeek<Show>(shows, DateTime.now())
    }

    // Grouping keeps each neighbourhood's shows in the order they came back, so when the list is
    // ranked "for you" the best matches lead every neighbourhood.
    return groupByNeighborhood<Show>(shows, neighborhoods ?? [], cityName)
  }, [section, fairs, shows, neighborhoods, cityName])

  const items = useMemo(
    () => toCityEventListItems(sections, collapsedSectionIds),
    [sections, collapsedSectionIds]
  )

  // Every save control on this screen — rows and map pins alike — is rendered from the
  // event list, never the home screen's rails.
  const rowContext: CityEventRowContext = useMemo(
    () => ({
      contextScreenOwnerType: OwnerType.cityGuideEventList,
      contextScreenOwnerSlug: citySlug,
    }),
    [citySlug]
  )

  // Cast the same way `renderItem` already does below: `sections` is generic over
  // `Show | Fair`, but each branch of the `section` switch above only ever populated it
  // with one of the two.
  const mapSections = useMemo(
    () =>
      section === "fairs"
        ? fairsToMapSections(sections as CityEventSection<Fair>[], rowContext)
        : showsToMapSections(sections as CityEventSection<Show>[], rowContext),
    [section, sections, rowContext]
  )

  const hasMappablePlaces = useMemo(
    () => mapSections.some((mapSection) => mapSection.places.length > 0),
    [mapSections]
  )

  const toggleSection = useCallback((sectionId: string) => {
    setCollapsedSectionIds((collapsed) => {
      const next = new Set(collapsed)

      if (next.has(sectionId)) {
        next.delete(sectionId)
      } else {
        next.add(sectionId)
      }

      return next
    })
  }, [])

  const renderItem = useCallback(
    ({ item }: { item: CityEventListItem<Event> }) => {
      if (item.kind === "header") {
        return (
          <CityEventSectionHeader
            title={item.title}
            isExpanded={item.isExpanded}
            onToggle={() => toggleSection(item.sectionId)}
          />
        )
      }

      return section === "fairs"
        ? renderFairRow(item.item as Fair, rowContext)
        : renderShowRow(item.item as Show, rowContext)
    },
    [section, toggleSection, rowContext]
  )

  // Counted from what the query returned, never from the flattened list: collapsing a
  // section removes rows from `items` and would otherwise render "Showing 0 of 143".
  const fetchedCount = section === "fairs" ? fairs.length : shows.length

  useEffect(() => {
    trackEvent(tracks.screen(section, citySlug))
  }, [trackEvent, section, citySlug])

  return (
    <ProvideScreenTrackingWithCohesionSchema
      info={screen({
        context_screen_owner_type: OwnerType.cityGuideEventList,
        context_screen_owner_slug: citySlug,
      })}
    >
      <AddToItineraryProvider citySlug={citySlug} cityName={cityName}>
        <Screen>
          {/*
          Screen.AnimatedHeader and Screen.StickySubHeader are both driven by scroll events
          from Screen.FlatList (`Screen.useListenForScreenScroll`). Map mode has no scroll
          view feeding them, so rather than leave them frozen mid-animation they are
          swapped for a plain `Screen.Header` below — the same trade the itinerary screen's
          map mode already made.
        */}
          {!isMapView ? (
            <>
              <Screen.AnimatedHeader title={TITLES[section]} onBack={goBack} />
              <Screen.StickySubHeader title={TITLES[section]} />
            </>
          ) : (
            <Screen.Header
              title={TITLES[section]}
              // On the map, back means "back to the list" rather than leaving the screen. The
              // map is a mode of this screen, not a screen of its own.
              onBack={() => setIsMapView(false)}
            />
          )}

          <Screen.Body fullwidth>
            {/*
              Rendered outside the list/empty-state branches so the input keeps focus (and the
              keyword) when a search matches nothing.
            */}
            {!!searchEnabled && !isMapView && (
              <Flex px={2} pb={1} flexDirection="row" alignItems="center" gap={1}>
                <Flex flex={1} overflow="hidden">
                  {/* Not RoundSearchInput: it swaps its icon for a back arrow while focused. */}
                  <SearchInput
                    testID="city-event-list-search-input"
                    placeholder="Search by show or gallery name"
                    placeholderTextColor={color("mono60")}
                    accessibilityLabel="Search current shows by show or gallery name"
                    value={keyword}
                    onChangeText={setKeyword}
                    onClear={() => setKeyword("")}
                  />
                </Flex>

                <Touchable
                  testID="city-event-list-filter-button"
                  accessibilityRole="button"
                  accessibilityLabel={
                    activeFiltersCount > 0 ? `Filter, ${activeFiltersCount} applied` : "Filter"
                  }
                  hitSlop={ICON_HIT_SLOP}
                  onPress={() => {
                    KeyboardController.dismiss()
                    setIsFilterSheetVisible(true)
                  }}
                >
                  <FilterIcon width={22} height={22} />
                  {activeFiltersCount > 0 && (
                    <Flex
                      position="absolute"
                      top={-4}
                      right={-4}
                      width={8}
                      height={8}
                      borderRadius={4}
                      backgroundColor="blue100"
                    />
                  )}
                </Touchable>
              </Flex>
            )}

            {items.length === 0 ? (
              <Flex px={2} py={2}>
                <SimpleMessage>
                  {isSearching
                    ? `No shows match “${keyword.trim()}”.`
                    : `There is nothing to show here yet. Check back later to see events in ${cityName}.`}
                </SimpleMessage>
              </Flex>
            ) : isMapView ? (
              <MapView
                sections={mapSections}
                citySlug={citySlug}
                contextScreenOwnerType={OwnerType.cityGuideEventList}
                contextScreenOwnerSlug={citySlug}
                selectedPlaceId={selectedPlaceId}
                onSelectPlace={setSelectedPlaceId}
                // The itinerary's default (60) is tuned for its own transparent, headerless
                // map. Here a solid Screen.Header already occupies the space above the map,
                // so the pills need no extra clearance beyond the safe-area inset MapView
                // already adds.
                pillsTopOffset={0}
              />
            ) : (
              <Screen.FlatList<CityEventListItem<Event>>
                data={items}
                renderItem={renderItem}
                keyExtractor={cityEventListKey}
                style={{ opacity: isRefetching ? 0.5 : 1 }}
                contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
                ListFooterComponent={
                  totalCount > PAGE_SIZE && !isSearching ? (
                    <Flex py={2}>
                      <Text variant="xs" color="mono60">
                        {`Showing ${fetchedCount} of ${totalCount}`}
                      </Text>
                    </Flex>
                  ) : undefined
                }
              />
            )}

            {/*
            Hidden with nothing to map: with zero valid places the camera target is
            undefined and the map opens on Mapbox's world view rather than framing anything.
          */}
            {items.length > 0 && !!hasMappablePlaces && (
              <MotiView
                from={{ opacity: 0.5, translateY: 0 }}
                animate={{ opacity: 1, translateY: -60 }}
                transition={{ type: "timing", duration: 300, delay: 200 }}
              >
                <Flex
                  style={{
                    width: "100%",
                    justifyContent: "center",
                    alignItems: "center",
                    position: "absolute",
                    bottom: -50,
                    zIndex: 1000,
                  }}
                >
                  <Button
                    testID="city-event-list-view-toggle"
                    size="small"
                    onPress={() => {
                      trackEntity({
                        action_name: isMapView
                          ? Schema.ActionNames.CityGuideShowList
                          : Schema.ActionNames.CityGuideShowMap,
                        action_type: Schema.ActionTypes.Tap,
                        owner_type: Schema.OwnerEntityTypes.CityGuide,
                        owner_slug: citySlug,
                      })
                      trackCohesionEvent({
                        action: ActionType.tappedNavigationTab,
                        context_module: ContextModule.cityGuideMapToggle,
                        context_screen_owner_type: OwnerType.cityGuideEventList,
                        context_screen_owner_slug: citySlug,
                        subject: isMapView ? "list" : "map",
                      })
                      setIsMapView((current) => !current)
                    }}
                  >
                    {isMapView ? "Show in List" : "Show on Map"}
                  </Button>
                </Flex>
              </MotiView>
            )}
          </Screen.Body>

          {!!searchEnabled && (
            <CityShowsFilterSheet
              visible={isFilterSheetVisible}
              filters={filters}
              canRankForYou={showsForYou}
              onChange={changeFilters}
              onReset={() => changeFilters(defaultFilters)}
              onClose={() => setIsFilterSheetVisible(false)}
            />
          )}
        </Screen>
      </AddToItineraryProvider>
    </ProvideScreenTrackingWithCohesionSchema>
  )
}

/**
 * Headers key on the section id, rows on the entity id. Both are stable across a collapse,
 * which shifts every index below the toggled header.
 */
const cityEventListKey = (item: CityEventListItem<Event>) =>
  item.kind === "header" ? `header-${item.sectionId}` : `row-${item.item.id}`

const Query = graphql`
  query CityEventListScreenQuery(
    $citySlug: String!
    $includeFairs: Boolean!
    $includeShows: Boolean!
    $showStatus: EventStatus!
    $sort: ShowSorts!
    $forYou: Boolean!
  ) {
    city(slug: $citySlug) {
      name
      neighborhoods {
        slug
        name
      }

      fairsConnection(first: 100, status: CURRENT, sort: START_AT_ASC) @include(if: $includeFairs) {
        totalCount
        edges {
          node {
            ...CityGuideFair_fair
          }
        }
      }

      showsConnection(
        first: 100
        status: $showStatus
        dayThreshold: 14
        sort: $sort
        forYou: $forYou
        includeStubShows: false
      ) @include(if: $includeShows) {
        totalCount
        edges {
          node {
            ...CityGuideShow_show
          }
        }
      }
    }
  }
`

/**
 * Follows `CitySectionList`'s own `tracks` shape (`CitySectionList.tsx:249-273`) rather than
 * inventing new event names. `CityGuideShowsList` is a new page name (added alongside this
 * screen) because no existing value covers "Current Shows" the way `CityGuideFairsList` and
 * `CityGuideOpeningSoonList` already cover the other two sections.
 */
const tracks = {
  screen: (section: CityEventSectionKey, citySlug: string) => {
    const contextScreen = {
      fairs: Schema.PageNames.CityGuideFairsList,
      shows: Schema.PageNames.CityGuideShowsList,
      opening: Schema.PageNames.CityGuideOpeningSoonList,
    }[section]

    return {
      context_screen: contextScreen,
      context_screen_owner_type: Schema.OwnerEntityTypes.CityGuide,
      context_screen_owner_slug: citySlug,
      context_screen_owner_id: citySlug,
    }
  },
}

export const CityEventListScreen = withSuspense({
  Component: CityEventList,
  LoadingFallback: SpinnerFallback,
  ErrorFallback: (fallbackProps) => (
    <LoadFailureView error={fallbackProps.error} onRetry={fallbackProps.resetErrorBoundary} />
  ),
})
