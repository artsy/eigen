import { ContextModule } from "@artsy/cohesion"
import {
  ArtworkIcon,
  FairIcon,
  FollowArtistIcon,
  GavelIcon,
  HeartStrokeIcon,
  ImageSetIcon,
  InstitutionIcon,
  PublicationIcon,
  SparklesMessageIcon,
} from "@artsy/icons/native"
import {
  Flex,
  FlexProps,
  Pill,
  Skeleton,
  Spacer,
  Text,
  useColor,
  useSpace,
} from "@artsy/palette-mobile"
import { HomeViewSectionNavigationPillsQuery } from "__generated__/HomeViewSectionNavigationPillsQuery.graphql"
import {
  HomeViewSectionNavigationPills_section$data,
  HomeViewSectionNavigationPills_section$key,
} from "__generated__/HomeViewSectionNavigationPills_section.graphql"
import { Pin } from "app/Components/Icons/Pin"
import { HomeViewSectionSentinel } from "app/Scenes/HomeView/Components/HomeViewSectionSentinel"
import { FeaturedPillGlow } from "app/Scenes/HomeView/Sections/Components/FeaturedPillGlow"
import { useHomeViewTracking } from "app/Scenes/HomeView/hooks/useHomeViewTracking"
import { RouterLink } from "app/system/navigation/RouterLink"
import { matchRoute } from "app/system/navigation/utils/matchRoute"
import { useIsAIContentEnabled } from "app/utils/hooks/useIsAIContentEnabled"
import { NoFallback, withSuspense } from "app/utils/hooks/withSuspense"
import React, { memo } from "react"
import { FlatList, Platform } from "react-native"
import { graphql, useFragment, useLazyLoadQuery } from "react-relay"
import type { SectionSharedProps } from "app/Scenes/HomeView/Sections/Section"

interface HomeViewSectionNavigationPillsProps {
  section: HomeViewSectionNavigationPills_section$key
  index: number
}

export type NavigationPill = NonNullable<
  NonNullable<NonNullable<HomeViewSectionNavigationPills_section$data>["navigationPills"]>[number]
>

export const HomeViewSectionNavigationPills: React.FC<HomeViewSectionNavigationPillsProps> = ({
  section: sectionProp,
  index,
  ...flexProps
}) => {
  const space = useSpace()

  const section = useFragment(sectionFragment, sectionProp)

  const tracking = useHomeViewTracking()

  const isAIContentEnabled = useIsAIContentEnabled()

  const navigationPills = section.navigationPills.filter((pill) => {
    if (!pill?.title || !pill.href) {
      return false
    }
    if (isAIContentEnabled) {
      return true
    }
    // Resolve the href to its route so an absolute art-assistant URL is blocked too, not just a
    // path that starts with /art-assistant.
    const route = matchRoute(pill.href)
    return !(route.type === "match" && route.module === "ArtAssistant")
  }) as NavigationPill[]

  if (!navigationPills.length) {
    return null
  }

  return (
    <Flex {...flexProps} mt={1}>
      <FlatList
        data={navigationPills}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ overflow: "visible" }}
        contentContainerStyle={[
          {
            paddingHorizontal: space(2),
          },
        ]}
        ItemSeparatorComponent={() => <Spacer x={0.5} />}
        renderItem={({ item: pill, index }) => (
          <Flex key={pill.title} style={{ position: "relative" }}>
            {!!pill.isFeatured && <FeaturedPillGlow />}

            <RouterLink
              hasChildTouchable
              to={pill.href}
              onPress={() => {
                tracking.tappedNavigationPillsGroup({
                  title: pill.title,
                  href: pill.href,
                  index: index,
                })
              }}
            >
              <Pill
                accessibilityLabel={pill.title}
                accessibilityRole="link"
                testID={`pill-${pill.title}`}
                variant="link"
                Icon={SUPPORTED_ICONS[pill.icon as string]}
              >
                <Text variant="xs" color="mono100">
                  {pill.title}
                </Text>
              </Pill>
            </RouterLink>
          </Flex>
        )}
      />

      <HomeViewSectionSentinel
        contextModule={section.contextModule as ContextModule}
        index={index}
      />
    </Flex>
  )
}

const sectionFragment = graphql`
  fragment HomeViewSectionNavigationPills_section on HomeViewSectionNavigationPills {
    internalID
    contextModule
    navigationPills {
      title
      href
      ownerType
      icon
      isFeatured
    }
  }
`

const homeViewSectionNavigationPillsQuery = graphql`
  query HomeViewSectionNavigationPillsQuery($id: String!) {
    homeView {
      section(id: $id) {
        ...HomeViewSectionNavigationPills_section
      }
    }
  }
`

const HomeViewSectionNavigationPillsPlaceholder: React.FC<FlexProps> = (flexProps) => {
  const space = useSpace()

  return (
    <Skeleton>
      <Flex {...flexProps} mt={1}>
        <FlatList
          data={NAVIGATION_LINKS_PLACEHOLDER}
          horizontal
          contentContainerStyle={{
            paddingHorizontal: space(2),
          }}
          showsHorizontalScrollIndicator={false}
          ItemSeparatorComponent={() => <Spacer x={0.5} />}
          renderItem={({ item: pill }) => (
            <Pill key={pill.title} variant="link" onPress={() => {}}>
              {Platform.OS === "ios" ? (
                <Text variant="xs" color="mono100" opacity={0}>
                  {pill.title}
                </Text>
              ) : (
                // 0 opacity text on android shows the text for a split second and breaks the experience
                // We want to avoid that. I'ts working fine on iOS
                <Flex width={50} />
              )}
            </Pill>
          )}
        />
      </Flex>
    </Skeleton>
  )
}

export const HomeViewSectionNavigationPillsQueryRenderer: React.FC<SectionSharedProps> = memo(
  withSuspense({
    Component: ({ sectionID, index, refetchKey, ...flexProps }) => {
      const data = useLazyLoadQuery<HomeViewSectionNavigationPillsQuery>(
        homeViewSectionNavigationPillsQuery,
        {
          id: sectionID,
        },
        {
          fetchKey: refetchKey,
          fetchPolicy: "store-and-network",
        }
      )

      if (!data.homeView.section) {
        return null
      }

      return (
        <HomeViewSectionNavigationPills
          section={data.homeView.section}
          index={index}
          {...flexProps}
        />
      )
    },
    LoadingFallback: HomeViewSectionNavigationPillsPlaceholder,
    ErrorFallback: NoFallback,
  })
)

export const NAVIGATION_LINKS_PLACEHOLDER: Array<NavigationPill> = [
  {
    title: "Follows",
    href: "/favorites",
    ownerType: "whatever",
    icon: "HeartIcon",
    isFeatured: false,
  },
  {
    title: "Auctions",
    href: "/auctions",
    ownerType: "whatever",
    icon: "HeartIcon",
    isFeatured: false,
  },
  {
    title: "Saves",
    href: "/favorites/saves",
    ownerType: "whatever",
    icon: "HeartIcon",
    isFeatured: false,
  },
  {
    title: "Art under $1000",
    href: "/collect",
    ownerType: "whatever",
    icon: "HeartIcon",
    isFeatured: false,
  },
  {
    title: "Price Database",
    href: "/price-database",
    ownerType: "whatever",
    icon: "HeartIcon",
    isFeatured: false,
  },
  {
    title: "Editorial",
    href: "/news",
    ownerType: "whatever",
    icon: "HeartIcon",
    isFeatured: false,
  },
]

const MapPinIcon = () => {
  const color = useColor()
  return (
    <Flex mr={0.5}>
      <Pin color={color("mono100")} pinWidth={16} pinHeight={16} />
    </Flex>
  )
}

const SUPPORTED_ICONS: Record<string, React.FC> = {
  ArtworkIcon,
  FairIcon,
  FollowArtistIcon,
  GavelIcon,
  HeartStrokeIcon,
  ImageSetIcon,
  InstitutionIcon,
  PublicationIcon,
  SparklesMessageIcon,
  MapPinIcon,
}
