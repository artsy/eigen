import { fireEvent, screen } from "@testing-library/react-native"
import { OnboardingSocialLink } from "app/Scenes/Onboarding/Screens/OnboardingSocialLink"
import { OAuthProvider } from "app/store/AuthModel"
import { GlobalStore } from "app/store/GlobalStore"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { Platform } from "react-native"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { RelayEnvironmentProvider } from "react-relay"
import { createMockEnvironment } from "relay-test-utils"
import type { OnboardingNavigationStack } from "app/Scenes/Onboarding/Screens/Onboarding"

describe("OnboardingSocialLink", () => {
  let mockEnvironment: ReturnType<typeof createMockEnvironment>
  const navigationMock = {
    addListener: jest.fn(),
    navigate: jest.fn(),
  }
  beforeEach(() => {
    mockEnvironment = createMockEnvironment()
  })

  const defaultParams = {
    email: "email@mail.com",
    name: "my Name",
    tokenForProviderToBeLinked: "oauthtoken",
    providers: ["email", "google", "apple"] as OAuthProvider[],
    providerToBeLinked: "facebook" as OAuthProvider,
  }

  const getWrapper = async (routeParams?: OnboardingNavigationStack["OnboardingSocialLink"]) => {
    await renderWithWrappers(
      <RelayEnvironmentProvider environment={mockEnvironment}>
        <SafeAreaProvider initialSafeAreaInsets={{ top: 1, left: 2, right: 3, bottom: 4 }}>
          <OnboardingSocialLink
            navigation={navigationMock as any}
            route={{ params: { ...defaultParams, ...routeParams } } as any}
          />
        </SafeAreaProvider>
      </RelayEnvironmentProvider>
    )
  }

  describe("Link Account Buttons", () => {
    it("Google Link Account Button logs in With Google and passes onSignIn callback", async () => {
      const mockAuthGoogle = jest.fn(() => ({ success: true })) as any
      GlobalStore.actions.auth.authGoogle = mockAuthGoogle
      const params = { ...defaultParams, providers: ["email", "google"] as OAuthProvider[] }
      await getWrapper(params)

      const linkWithGoogle = screen.getByTestId("linkWithGoogle")
      expect(linkWithGoogle).toBeDefined()
      await fireEvent.press(linkWithGoogle)

      expect(mockAuthGoogle).toBeCalledWith(
        expect.objectContaining({
          signInOrUp: "signIn",
          onSignIn: expect.any(Function),
        })
      )
    })

    it("Apple Link Account Button logs in With Apple and passes onSignIn callback", async () => {
      Platform.OS = "ios"
      Object.defineProperty(Platform, "Version", {
        get: () => 14,
      })

      const mockAuthApple = jest.fn(() => ({ success: true })) as any
      GlobalStore.actions.auth.authApple = mockAuthApple

      const params = {
        ...defaultParams,
        providers: ["email", "apple"] as OAuthProvider[],
        tokenforProviderToBeLinked: {
          idToken: "idToken",
          appleUid: "appleUid",
        },
      }
      await getWrapper(params)

      const linkWithApple = screen.getByTestId("linkWithApple")
      await fireEvent.press(linkWithApple)
      expect(mockAuthApple).toBeCalledWith({
        onSignIn: expect.any(Function),
      })
    })

    it("Facebook Link Account Button logs in With Facebook and passes onSignIn callback", async () => {
      const mockAuthFB = jest.fn(() => ({ success: true })) as any
      GlobalStore.actions.auth.authFacebook = mockAuthFB

      const params = {
        ...defaultParams,
        providers: ["email", "facebook"] as OAuthProvider[],
        providerToBeLinked: "google" as OAuthProvider,
      }
      await getWrapper(params)

      const linkWithFacebook = screen.getByTestId("linkWithFacebook")
      await fireEvent.press(linkWithFacebook)
      expect(mockAuthFB).toBeCalledWith({
        signInOrUp: "signIn",
        onSignIn: expect.any(Function),
      })
    })

    it("Facebook Link Account Button shows body text when Facebook is the only provider", async () => {
      const params = {
        ...defaultParams,
        providers: ["facebook"] as OAuthProvider[],
        providerToBeLinked: "google" as OAuthProvider,
      }
      await getWrapper(params)
      expect(screen.getByTestId("linkWithFacebook")).toBeDefined()
      expect(
        screen.getByText(
          "You already have an account with that email address. Link both log-in options to your Artsy account, by logging in now with your previous log-in method."
        )
      ).toBeDefined()
    })

    it("Email Link Account Button switches screen to show only password form", async () => {
      await getWrapper()
      expect(() => screen.getByTestId("artsySocialLinkPasswordInput")).toThrow(
        "Unable to find an element with testID: artsySocialLinkPasswordInput"
      )
      await fireEvent.press(screen.getByTestId("linkWithEmail"))
      expect(screen.getByTestId("artsySocialLinkPasswordInput")).toBeDefined()
    })
  })
})
