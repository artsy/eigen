import { Flex, Input, Screen, Spacer, Text, InputRef } from "@artsy/palette-mobile"
import { CompleteMyProfileStore } from "app/Scenes/CompleteMyProfile/CompleteMyProfileProvider"
import { Footer } from "app/Scenes/CompleteMyProfile/Footer"
import { useCompleteProfile } from "app/Scenes/CompleteMyProfile/hooks/useCompleteProfile"
import { KeyboardAvoidingContainer } from "app/utils/keyboard/KeyboardAvoidingContainer"
import React, { useRef } from "react"

export const ProfessionStep: React.FC = () => {
  const ref = useRef<InputRef>(null)
  const { goNext } = useCompleteProfile()

  const profession = CompleteMyProfileStore.useStoreState((state) => state.progressState.profession)
  const setProgressState = CompleteMyProfileStore.useStoreActions(
    (actions) => actions.setProgressState
  )

  const handleOnChange = (text: string) => {
    setProgressState({ type: "profession", value: text })
  }

  return (
    <Screen safeArea={false}>
      <Screen.Body pt={2} fullwidth disableKeyboardAvoidance>
        <KeyboardAvoidingContainer style={{ justifyContent: "space-between" }}>
          <Flex px={2} onLayout={() => ref.current?.focus()}>
            <Text variant="lg-display">Add your profession</Text>

            <Spacer y={1} />

            <Text color="mono60">
              Accelerate conversations with galleries by providing quick insights into your
              background.
            </Text>

            <Spacer y={2} />

            <Input
              aria-label="Profession"
              placeholder="Profession"
              title="Profession"
              value={profession as string}
              onChangeText={handleOnChange}
              // Android keyboard doesn't work so great with autofocus prop, slower devices don't measure 100% right the layout
              ref={ref}
            />
          </Flex>
        </KeyboardAvoidingContainer>

        <Footer isFormDirty={!!profession} onGoNext={goNext} />
      </Screen.Body>
    </Screen>
  )
}
