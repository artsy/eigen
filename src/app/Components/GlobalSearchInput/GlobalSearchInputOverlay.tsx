import { ContextModule, ScreenOwnerType } from "@artsy/cohesion"
import {
  Box,
  Flex,
  RoundSearchInput,
  SEARCH_INPUT_CONTAINER_BORDER_RADIUS,
  Spacer,
  useSpace,
} from "@artsy/palette-mobile"
import { Portal } from "@gorhom/portal"
import { useNavigation } from "@react-navigation/native"
import { ArtAssistantSearchButton } from "app/Components/GlobalSearchInput/ArtAssistantSearchButton"
import { AskArtAssistantFloatingButton } from "app/Components/GlobalSearchInput/AskArtAssistantFloatingButton"
import { GlobalSearchInputOverlayEmptyState } from "app/Components/GlobalSearchInput/GlobalSearchInputOverlayEmptyState"
import { tappedArtAssistant } from "app/Components/GlobalSearchInput/artAssistantTracks"
import { useSearch } from "app/Components/GlobalSearchInput/useSearch"
import {
  SEARCH_BY_PHOTO_ICON_CONTAINER_WIDTH,
  SearchByPhotoIconButton,
} from "app/Components/SearchByPhotoButton/SearchByPhotoIconButton"
import { tappedSearchByImage } from "app/Components/SearchByPhotoButton/tracks"
import { DEFAULT_SCREEN_ANIMATION_DURATION } from "app/Components/constants"
import { RecentSearches } from "app/Scenes/Search/RecentSearches"
import { SEARCH_INPUT_PLACEHOLDER, shouldStartSearching } from "app/Scenes/Search/Search"
import { SearchContext } from "app/Scenes/Search/SearchContext"
import { useRecentSearches } from "app/Scenes/Search/SearchModel"
import { SearchPills } from "app/Scenes/Search/SearchPills"
import { SearchResults } from "app/Scenes/Search/SearchResults"
import { TrendingSearches } from "app/Scenes/Search/TrendingSearches/TrendingSearches"
import { SEARCH_PILLS } from "app/Scenes/Search/constants"
// eslint-disable-next-line no-restricted-imports
import { navigate } from "app/system/navigation/navigate"
import { useBackHandler } from "app/utils/hooks/useBackHandler"
import { useEnableArtAssistant } from "app/utils/hooks/useEnableArtAssistant"
import { useEnableArtsyLens } from "app/utils/hooks/useEnableArtsyLens"
import { useEnableAskArtAssistantFloatingButton } from "app/utils/hooks/useEnableAskArtAssistantFloatingButton"
import { useFeatureFlag } from "app/utils/hooks/useFeatureFlag"
import { useHideOnScroll } from "app/utils/hooks/useHideOnScroll"
import { Suspense, useEffect, useMemo, useRef, useState } from "react"
import { NativeScrollEvent, NativeSyntheticEvent, ScrollView, StyleSheet } from "react-native"
import { KeyboardController } from "react-native-keyboard-controller"
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { graphql } from "react-relay"
import { useTracking } from "react-tracking"

export const globalSearchInputOverlayQuery = graphql`
  query GlobalSearchInputOverlayQuery($term: String!, $skipSearchQuery: Boolean!) {
    viewer @skip(if: $skipSearchQuery) {
      ...SearchPills_viewer @arguments(term: $term)
    }
  }
`

const GlobalSearchInputOverlayContent: React.FC<{
  query: string
  onPillPress?: () => void
  onResultsScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
}> = ({ query, onPillPress, onResultsScroll }) => {
  const space = useSpace()
  const {
    data,
    isSelected,
    handlePillPress,
    searchPillsRef,
    selectedPill,
    searchProviderValues,
    isLoading,
    refetch,
  } = useSearch({ query })

  const recentSearches = useRecentSearches()
  const showTrendingSearches = useFeatureFlag("AREnableTrendingSearchesInSearchModal")

  const searchContextValue = useMemo(
    () => ({ ...searchProviderValues, onResultsScroll }),
    [searchProviderValues, onResultsScroll]
  )

  const renderIdleState = () => {
    if (showTrendingSearches) {
      return <TrendingSearches />
    }

    return (
      <ScrollView
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: space(2),
          paddingBottom: space(6),
        }}
      >
        {recentSearches.length ? <RecentSearches /> : <GlobalSearchInputOverlayEmptyState />}
      </ScrollView>
    )
  }

  return (
    <SearchContext.Provider value={searchContextValue}>
      {shouldStartSearching(query) && !!data.viewer ? (
        <>
          <Box mb={1}>
            <SearchPills
              viewer={data.viewer}
              ref={searchPillsRef}
              pills={SEARCH_PILLS}
              onPillPress={(pill) => {
                handlePillPress(pill)
                onPillPress?.()
              }}
              isSelected={isSelected}
              isLoading={isLoading}
            />
          </Box>
          <SearchResults
            selectedPill={selectedPill}
            query={query}
            onRetry={() => {
              refetch({ term: query, skipSearchQuery: false })
            }}
          />
        </>
      ) : (
        renderIdleState()
      )}
    </SearchContext.Provider>
  )
}

export const GlobalSearchInputOverlay: React.FC<{
  ownerType: ScreenOwnerType
  visible: boolean
  hideModal: () => void
}> = ({ hideModal, ownerType, visible }) => {
  const [query, setQuery] = useState("")
  const [shouldRender, setShouldRender] = useState(false)
  const insets = useSafeAreaInsets()
  const { goBack, canGoBack } = useNavigation()
  const opacity = useSharedValue(0)
  const enableArtsyLens = useEnableArtsyLens()
  const showArtAssistant = useEnableArtAssistant()
  const {
    enableAskArtAssistantFloatingButton: enableAskArtAssistantButton,
    trackExperiment: trackAskArtAssistantExperiment,
  } = useEnableAskArtAssistantFloatingButton()
  // The A/B test counts a user once they type a query that shows the button in the experiment arm
  const hasTrackedAskArtAssistantExperiment = useRef(false)
  const askArtAssistantButton = useHideOnScroll()
  const tracking = useTracking()

  const trimmedQuery = query.trim()
  const showAskArtAssistantButton =
    enableAskArtAssistantButton && shouldStartSearching(trimmedQuery)

  useBackHandler(() => {
    if (!!canGoBack()) {
      goBack()
      return true
    }

    if (visible) {
      hideModal()
      return true
    }

    return false
  })

  useEffect(() => {
    if (visible) {
      setShouldRender(true)
      opacity.value = withTiming(1, { duration: DEFAULT_SCREEN_ANIMATION_DURATION })
    } else {
      KeyboardController.dismiss()
      opacity.value = withTiming(0, { duration: DEFAULT_SCREEN_ANIMATION_DURATION }, (finished) => {
        if (finished) {
          runOnJS(setShouldRender)(false)
        }
      })
      setQuery("")
      hasTrackedAskArtAssistantExperiment.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])

  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: opacity.value,
    }
  })

  if (!shouldRender) {
    return null
  }

  return (
    <Portal hostName={`${ownerType}-SearchOverlay`}>
      <Animated.View style={[StyleSheet.absoluteFill, animatedStyle]}>
        <Flex
          flex={1}
          backgroundColor="mono0"
          style={{ top: insets.top, marginBottom: insets.bottom }}
        >
          <Flex px={2} mt={2} flexDirection="row" alignItems="center" gap={1}>
            <Flex
              flex={1}
              flexDirection="row"
              backgroundColor="mono5"
              borderRadius={SEARCH_INPUT_CONTAINER_BORDER_RADIUS}
            >
              <Flex flex={1}>
                <RoundSearchInput
                  placeholder={SEARCH_INPUT_PLACEHOLDER}
                  accessibilityHint="Search artists, artworks, galleries etc."
                  accessibilityLabel="Search artists, artworks, galleries etc."
                  maxLength={55}
                  numberOfLines={1}
                  onChangeText={(text) => {
                    setQuery(text)

                    if (
                      !hasTrackedAskArtAssistantExperiment.current &&
                      shouldStartSearching(text.trim())
                    ) {
                      hasTrackedAskArtAssistantExperiment.current = true
                      trackAskArtAssistantExperiment({
                        context_module: ContextModule.searchOverlay,
                        context_owner_type: ownerType,
                      })
                    }

                    // Bring the button back for every new set of results
                    askArtAssistantButton.reset()
                  }}
                  autoFocus
                  multiline={false}
                  onLeftIconPress={() => {
                    hideModal()
                  }}
                />
              </Flex>

              {!!enableArtsyLens && !query && (
                <Flex
                  alignItems="center"
                  justifyContent="center"
                  testID="search-overlay-camera-icon-container"
                  width={SEARCH_BY_PHOTO_ICON_CONTAINER_WIDTH}
                >
                  <SearchByPhotoIconButton
                    testID="search-overlay-camera-icon"
                    onPress={() => {
                      tracking.trackEvent(
                        tappedSearchByImage({
                          contextModule: ContextModule.searchOverlay,
                          contextScreenOwnerType: ownerType,
                          type: "search_input_icon",
                        })
                      )
                      hideModal()
                      navigate("/lens")
                    }}
                  />
                </Flex>
              )}
            </Flex>

            {/* The floating button takes over once it shows. Until then both A/B arms look the
                same, which is what lets the test count users only from that point */}
            {!!showArtAssistant && !showAskArtAssistantButton && (
              <ArtAssistantSearchButton
                testID="art-assistant-search-overlay-button"
                onPress={() => {
                  tracking.trackEvent(
                    tappedArtAssistant({
                      contextModule: ContextModule.searchOverlay,
                      contextScreenOwnerType: ownerType,
                      type: "icon",
                    })
                  )
                  hideModal()

                  if (trimmedQuery) {
                    navigate("/art-assistant", { passProps: { initialPrompt: trimmedQuery } })
                  } else {
                    navigate("/art-assistant")
                  }
                }}
              />
            )}
          </Flex>

          <Spacer y={2} />

          <Suspense fallback={null}>
            <GlobalSearchInputOverlayContent
              query={query}
              onPillPress={askArtAssistantButton.reset}
              onResultsScroll={
                showAskArtAssistantButton ? askArtAssistantButton.onScroll : undefined
              }
            />
          </Suspense>

          {/* Mounted before there's a query, so it's already in place when it shows */}
          {!!enableAskArtAssistantButton && (
            <AskArtAssistantFloatingButton
              contextScreenOwnerType={ownerType}
              isVisible={askArtAssistantButton.isVisible}
              query={showAskArtAssistantButton ? trimmedQuery : ""}
            />
          )}
        </Flex>
      </Animated.View>
    </Portal>
  )
}
