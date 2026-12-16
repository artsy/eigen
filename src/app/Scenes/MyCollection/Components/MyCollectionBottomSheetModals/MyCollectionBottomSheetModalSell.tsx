import { Button, Checkbox, Flex, Text, useColor, useSpace } from "@artsy/palette-mobile"
import { BOTTOM_TABS_HEIGHT } from "@artsy/palette-mobile/dist/elements/Screen/StickySubHeader"
import { BottomSheetView } from "@gorhom/bottom-sheet"
import { MyCollectionBottomSheetModalSellAcceptTermsMutation } from "__generated__/MyCollectionBottomSheetModalSellAcceptTermsMutation.graphql"
import { MyCollectionBottomSheetModalSellQuery } from "__generated__/MyCollectionBottomSheetModalSellQuery.graphql"
import { AutomountedBottomSheetModal } from "app/Components/BottomSheet/AutomountedBottomSheetModal"
import { MyCollectionTabsStore } from "app/Scenes/MyCollection/State/MyCollectionTabsStore"
// eslint-disable-next-line no-restricted-imports
import { navigate } from "app/system/navigation/navigate"
import { useClientQuery } from "app/utils/useClientQuery"
import { useEffect, useState } from "react"
import { Alert } from "react-native"
import { graphql, useMutation } from "react-relay"

/**
 * Shown when tapping "Sell" in My Collection, before continuing to the sell flow.
 */
export const MyCollectionBottomSheetModalSell: React.FC<{ isVisible: boolean }> = ({
  isVisible,
}) => {
  const setViewKind = MyCollectionTabsStore.useStoreActions((state) => state.setViewKind)

  const space = useSpace()
  const color = useColor()
  const [agreed, setAgreed] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)

  const { data } = useClientQuery<MyCollectionBottomSheetModalSellQuery>({
    query,
    cacheConfig: { fetchPolicy: "network-only" },
  })
  const hasAcceptedTerms = !!data?.me?.hasAcceptedResaleTerms

  const [commitAcceptTerms, isSaving] =
    useMutation<MyCollectionBottomSheetModalSellAcceptTermsMutation>(acceptTermsMutation)

  useEffect(() => {
    if (hasAcceptedTerms) setAgreed(true)
  }, [hasAcceptedTerms])

  const dismiss = () => {
    setAgreed(false)
    setSaveFailed(false)
    setViewKind({ viewKind: null })
  }

  const openSellFlow = () => {
    dismiss()
    navigate("/my-collection/sell")
  }

  const handleContinue = () => {
    if (hasAcceptedTerms) {
      openSellFlow()
      return
    }

    setSaveFailed(false)
    commitAcceptTerms({
      variables: { input: { acceptedResaleTerms: true } },
      onCompleted: (response) => {
        if (response.updateMyUserProfile?.me?.hasAcceptedResaleTerms) {
          openSellFlow()
        } else {
          setSaveFailed(true)
        }
      },
      onError: () => setSaveFailed(true),
    })
  }

  return (
    <AutomountedBottomSheetModal
      sentryName="MyCollectionBottomSheetModalSell"
      visible={isVisible}
      backgroundStyle={{
        backgroundColor: color("mono0"),
      }}
      onDismiss={dismiss}
    >
      <BottomSheetView
        style={{
          paddingHorizontal: space(2),
          paddingBottom: BOTTOM_TABS_HEIGHT,
        }}
      >
        <Flex pt={1} gap={2}>
          <Flex
            alignSelf="flex-start"
            backgroundColor="blue10"
            borderRadius={11}
            px={1}
            py={0.5}
            testID="sell-beta-pill"
          >
            <Text variant="xxs" weight="medium" color="blue100" caps>
              Beta
            </Text>
          </Flex>

          <Flex gap={1}>
            <Text variant="md">This is a new feature</Text>
            <Text variant="xs" color="mono60">
              This program is in beta, so works you submit won’t go up for sale right away. We’re
              looking for collectors to work with us as part of this early initiative — they’ll
              become preferred sellers once we launch more broadly.
            </Text>

            <Text variant="xs" color="mono60">
              Eligible works will be reviewed by our auction team. We can then share data with you
              on demand for your works, such as how many people have viewed or saved them.
            </Text>

            <Checkbox
              checked={agreed}
              text={
                <Text variant="xs">
                  I agree to the{" "}
                  <Text variant="xs" underline onPress={() => Alert.alert("Not yet implemented")}>
                    terms and conditions
                  </Text>
                </Text>
              }
              accessibilityLabel="I agree to the terms and conditions"
              accessibilityState={{ checked: agreed }}
              py={1}
              onPress={() => setAgreed(!agreed)}
            />
          </Flex>

          {!!saveFailed && (
            <Text variant="xs" color="red100">
              We couldn’t save your agreement. Please try again.
            </Text>
          )}

          <Button
            block
            haptic
            variant="fillDark"
            disabled={!agreed}
            loading={isSaving}
            onPress={handleContinue}
          >
            Continue
          </Button>
        </Flex>
      </BottomSheetView>
    </AutomountedBottomSheetModal>
  )
}

const query = graphql`
  query MyCollectionBottomSheetModalSellQuery {
    me {
      hasAcceptedResaleTerms
    }
  }
`

const acceptTermsMutation = graphql`
  mutation MyCollectionBottomSheetModalSellAcceptTermsMutation($input: UpdateMyProfileInput!) {
    updateMyUserProfile(input: $input) {
      me {
        hasAcceptedResaleTerms
      }
    }
  }
`
