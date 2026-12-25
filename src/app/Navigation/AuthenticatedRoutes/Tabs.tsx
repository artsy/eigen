import { tappedTabBar } from "@artsy/cohesion"
import { Flex, Text, useColor } from "@artsy/palette-mobile"
import {
  BottomTabBar,
  BottomTabNavigationOptions,
  createBottomTabNavigator,
} from "@react-navigation/bottom-tabs"
import { PlatformPressable } from "@react-navigation/elements"
import { EventArg } from "@react-navigation/native"
import { createNativeStackNavigator } from "@react-navigation/native-stack"
import { ProgressiveOnboardingFavoritesTab } from "app/Components/ProgressiveOnboarding/ProgressiveOnboardingFavoritesTab"
import { ProgressiveOnboardingPriceRangeHome } from "app/Components/ProgressiveOnboarding/ProgressiveOnboardingPriceRangeHome"
import { FavoritesTab } from "app/Navigation/AuthenticatedRoutes/FavoritesTab"
import { HomeTab } from "app/Navigation/AuthenticatedRoutes/HomeTab"
import { InboxTab } from "app/Navigation/AuthenticatedRoutes/InboxTab"
import { ProfileTab } from "app/Navigation/AuthenticatedRoutes/ProfileTab"
import { SearchTab } from "app/Navigation/AuthenticatedRoutes/SearchTab"
import {
  useTabBarSide,
  useTabBarSideInsets,
} from "app/Navigation/AuthenticatedRoutes/TabBarSideProvider"
import { modalRoutes } from "app/Navigation/AuthenticatedRoutes/modalRoutes"
import {
  BOTTOM_TABS_HEIGHT,
  TAB_BAR_ANIMATION_DURATION,
} from "app/Navigation/AuthenticatedRoutes/tabsConstants"
import { tabsTracks } from "app/Navigation/AuthenticatedRoutes/tabsTracks"
import { useBottomTabsInset } from "app/Navigation/AuthenticatedRoutes/useBottomTabsInset"
import { internal_navigationRef } from "app/Navigation/navigationRef"
import { moduleDefinitions } from "app/Navigation/utils/moduleDefinitions"
import { useBottomTabsBadges } from "app/Navigation/utils/useBottomTabsBadges"
import { BottomTabOption, BottomTabType } from "app/Scenes/BottomTabs/BottomTabType"
import { BottomTabsIcon } from "app/Scenes/BottomTabs/BottomTabsIcon"
import { bottomTabsConfig } from "app/Scenes/BottomTabs/bottomTabsConfig"
import { Onboarding } from "app/Scenes/Onboarding/Screens/Onboarding/Onboarding"
import { GlobalStore } from "app/store/GlobalStore"
import { useEnvironmentColor } from "app/utils/hooks/useEnvironmentColor"
import { runAfterInteractions } from "app/utils/runAfterInteractions"
import { postEventToProviders } from "app/utils/track/providers"
import { useCallback, useEffect, useState } from "react"
import { Easing, Platform } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import type { AppModule } from "app/Navigation/routes"

if (Platform.OS === "ios") {
  require("app/Navigation/AuthenticatedRoutes/NativeScreens")
}

export type AuthenticatedRoutesParams = {
  Home: undefined
  Search: undefined
  Profile: undefined
  Inbox: undefined
  Favorites: undefined
} & { [key in AppModule]: undefined }

type TabRoutesParams = {
  home: undefined
  search: undefined
  inbox: undefined
  favorites: undefined
  profile: undefined
}

const Tab = createBottomTabNavigator<TabRoutesParams>()

const AppTabs: React.FC = () => {
  const { tabsBadges } = useBottomTabsBadges()
  const color = useColor()
  const environmentColor = useEnvironmentColor()
  const bottomTabsInset = useBottomTabsInset()
  const insets = useSafeAreaInsets()
  const side = useTabBarSide()
  const sideInsets = useTabBarSideInsets()

  const selectedTab = GlobalStore.useAppState((state) => state.bottomTabs.sessionState.selectedTab)

  const handleTabPress = useCallback(
    (e: Pick<EventArg<"tabPress", true>, "target">) => {
      // the tab name is saved in e.target postfixed with random string like sell-Nw_wCNTWwOg95v
      const tabName = Object.keys(bottomTabsConfig).find(
        (tab) => e.target?.startsWith(tab)
      ) as BottomTabType

      if (Object.keys(BottomTabOption).includes(tabName) && selectedTab !== tabName) {
        GlobalStore.actions.bottomTabs.setSelectedTab(tabName)
        postEventToProviders(
          tappedTabBar({
            tab: bottomTabsConfig[tabName as BottomTabType].analyticsDescription,
            contextScreenOwnerType: BottomTabOption[tabName as BottomTabType],
          })
        )
        // we are handling the tracking of the favorites tab withing the screen, as well as home
        // https://artsy.slack.com/archives/C05EQL4R5N0/p1744919145046069
        if (tabName !== "favorites" && tabName !== "home") {
          postEventToProviders(tabsTracks.tabScreenView(tabName))
        }
      }
    },
    [selectedTab]
  )

  const [hidesBottomTabs, setHidesBottomTabs] = useState(false)

  useEffect(() => {
    internal_navigationRef.current?.addListener("state", () => {
      const routeName = internal_navigationRef.current?.getCurrentRoute()?.name
      setHidesBottomTabs(
        moduleDefinitions[routeName as AppModule]?.options?.hidesBottomTabs ?? false
      )
    })
  }, [])

  const environmentTabBarStyle = environmentColor
    ? { borderColor: color(environmentColor), borderTopWidth: 1 }
    : {}

  const sideTabBarOptions: BottomTabNavigationOptions | null = side && {
    tabBarPosition: side,
    // The only variant that can have the labels below the icons at a side
    tabBarVariant: "material",
    tabBarActiveBackgroundColor: "transparent",
    // Here it would only stop the presses, the tab bar would still be in sight
    tabBarHideOnKeyboard: false,
    // It fills the room that the screens leave free for it, see ScreenWrapper
    tabBarStyle: {
      position: "absolute",
      zIndex: 1,
      width: sideInsets[side],
      paddingTop: insets.top,
      paddingBottom: insets.bottom,
      paddingStart: 0,
      paddingEnd: 0,
      display: hidesBottomTabs ? "none" : "flex",

      ...(environmentColor && { borderColor: color(environmentColor) }),
    },
  }

  return (
    <Tab.Navigator
      // With a new one for each side, it doesn't keep the native position that it slid to before
      tabBar={(props) => <BottomTabBar key={side} {...props} />}
      screenOptions={({ route }) => {
        return {
          animation: "none",
          headerShown: false,
          tabBarStyle: {
            animate: true,
            position: "absolute",
            height: bottomTabsInset,

            ...environmentTabBarStyle,
          },
          tabBarHideOnKeyboard: true,
          tabBarVisible: hidesBottomTabs,
          tabBarVisibilityAnimationConfig: {
            show: {
              animation: "timing",
              config: {
                duration: TAB_BAR_ANIMATION_DURATION,
                easing: Easing.inOut(Easing.ease),
              },
            },
            hide: {
              animation: "timing",
              config: {
                duration: TAB_BAR_ANIMATION_DURATION,
                easing: Easing.inOut(Easing.ease),
              },
            },
          },
          tabBarIcon: ({ focused }) => {
            // Rendered as elements, not as components declared in here: a component
            // defined inside this callback gets a new identity on every tab bar render,
            // which remounts the popovers below and can leave one stuck mid-open.
            const icon = (
              <Flex pt={1}>
                <BottomTabsIcon tab={route.name} state={focused ? "active" : "inactive"} />
              </Flex>
            )

            if (route.name === "profile") {
              return (
                <ProgressiveOnboardingPriceRangeHome>{icon}</ProgressiveOnboardingPriceRangeHome>
              )
            }

            if (route.name === "favorites") {
              return <ProgressiveOnboardingFavoritesTab>{icon}</ProgressiveOnboardingFavoritesTab>
            }

            return icon
          },
          // The tab labels clash with other "Search" buttons on Android, so e2e flows press tabs by this id
          tabBarButtonTestID: `bottom-tab-${route.name}`,
          tabBarButton: (props) => (
            <PlatformPressable
              {...props}
              style={side ? [props.style, { flex: 1, paddingVertical: 5 }] : props.style}
              android_ripple={{ color: "transparent" }} // Disables the ripple effect for Android
            />
          ),
          tabBarLabelPosition: "below-icon",
          tabBarLabel: () => {
            return (
              <Flex
                flex={1}
                position="absolute"
                alignItems="flex-end"
                justifyContent="flex-end"
                height={BOTTOM_TABS_HEIGHT}
                pb={0.5}
              >
                <Text
                  variant="xxs"
                  selectable={false}
                  textAlign="center"
                  color="mono100"
                  numberOfLines={1}
                >
                  {bottomTabsConfig[route.name].name}
                </Text>
              </Flex>
            )
          },
          tabBarActiveTintColor: color("mono100"),
          tabBarInactiveTintColor: color("mono100"),
          ...sideTabBarOptions,
          // At a side the tabs are at the bottom of the strip, clear of the clock
          tabBarItemStyle: side && {
            height: BOTTOM_TABS_HEIGHT,
            marginVertical: 0,
            marginTop: route.name === "home" ? "auto" : undefined,
          },
        }
      }}
      screenListeners={{
        tabPress: (e) => {
          // The goal of this is to queue up the tab press event to be handled after the tab has changed
          runAfterInteractions(() => {
            handleTabPress(e)
          })
        },
      }}
    >
      <Tab.Screen name="home" component={HomeTab} options={{ ...tabsBadges["home"] }} />
      <Tab.Screen name="search" component={SearchTab} />
      <Tab.Screen name="inbox" component={InboxTab} options={{ ...tabsBadges["inbox"] }} />
      <Tab.Screen
        name="favorites"
        component={FavoritesTab}
        options={{ ...tabsBadges["favorites"] }}
      />
      <Tab.Screen name="profile" component={ProfileTab} options={{ ...tabsBadges["profile"] }} />
    </Tab.Navigator>
  )
}

export const AuthenticatedRoutesStack = createNativeStackNavigator()

export const AuthenticatedRoutes: React.FC = () => {
  const onboardingState = GlobalStore.useAppState((state) => state.onboarding.onboardingState)

  if (onboardingState === "incomplete") {
    return <Onboarding />
  }

  return (
    <AuthenticatedRoutesStack.Navigator>
      <AuthenticatedRoutesStack.Group>
        <AuthenticatedRoutesStack.Screen
          name="AppTabs"
          component={AppTabs}
          options={{ headerShown: false }}
        />
        {modalRoutes()}
      </AuthenticatedRoutesStack.Group>
    </AuthenticatedRoutesStack.Navigator>
  )
}
