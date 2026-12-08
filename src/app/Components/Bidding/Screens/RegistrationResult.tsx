import { Text, Button } from "@artsy/palette-mobile"
import { NativeStackScreenProps } from "@react-navigation/native-stack"
import { Icon20 } from "app/Components/Bidding/Components/Icon"
import { Title } from "app/Components/Bidding/Components/Title"
import { Flex } from "app/Components/Bidding/Elements/Flex"
import { Markdown } from "app/Components/Markdown"
import { MarkdownText } from "app/Components/MarkdownText/MarkdownText"
import { NavigationHeader } from "app/Components/NavigationHeader"
import { dismissModal } from "app/system/navigation/navigate"
import { useFeatureFlag } from "app/utils/hooks/useFeatureFlag"
import { defaultRules } from "app/utils/renderMarkdown"
import { Schema, screenTrack } from "app/utils/track"
import React from "react"
import { BackHandler, NativeEventSubscription, View } from "react-native"
import { blockRegex } from "simple-markdown"
import type { BiddingNavigationStackParams } from "app/Navigation/AuthenticatedRoutes/BiddingNavigator"

type RegistrationResultProps = NativeStackScreenProps<
  BiddingNavigationStackParams,
  "RegistrationResult"
>

export enum RegistrationStatus {
  RegistrationStatusComplete = "RegistrationStatusComplete",
  RegistrationStatusPending = "RegistrationStatusPending",
  RegistrationStatusError = "RegistrationStatusError",
  RegistrationStatusNetworkError = "RegistrationStatusNetworkError",
}

const Icons = {
  RegistrationStatusComplete: require("images/circle-check-green.webp"),
  RegistrationStatusPending: require("images/circle-exclamation.webp"),
  RegistrationStatusNetworkError: require("images/circle-x-red.webp"),
  RegistrationStatusError: require("images/circle-x-red.webp"),
}

const registrationCompleteMessage = {
  title: "Registration complete",
  description: "Thank you for registering. You’re now eligible to bid on works in this sale.",
}

const registrationPendingMessage = {
  title: "Registration pending",
  description:
    "Artsy is reviewing your registration and you will receive an email when it has been confirmed. Please email [specialist@artsy.net](mailto:support@artsy.net) with any questions.\n" +
    "\n" +
    "In the meantime, you can still view works and watch lots you’re interested in.",
}

const registrationPendingDueToUnverifiedStatusMessage = {
  title: "Registration pending",
  description:
    "This auction requires Artsy to verify your identity before bidding.\n" +
    "\n" +
    "For details about identity verification, please see the [FAQ](/identity-verification-faq) or contact [verification@artsy.net](mailto:verification@artsy.net).\n" +
    "\n" +
    "A link to complete identity verification has been sent to your email.",
}

const registrationErrorMessage = {
  title: "An error occurred",
  description:
    "Please contact [support@artsy.net](mailto:support@artsy.net)\n" + "with any questions.",
}

const registrationNetworkErrorMessage = {
  title: "An error occurred",
  description: "Please\ncheck your internet connection\nand try again.",
}

const markdownRules = defaultRules({
  modal: true,
  ruleOverrides: {
    paragraph: {
      match: blockRegex(/^((?:[^\n]|\n(?! *\n))+)(?:\n *)/),
      react: (node, output, state) => {
        return (
          <Text variant="sm-display" key={state.key} textAlign="center">
            {output(node.content, state)}
          </Text>
        )
      },
    },
  },
})

const RegistrationResultMessage: React.FC<{ message: string }> = ({ message }) => {
  const enableEnrichedMarkdown = useFeatureFlag("AREnableEnrichedMarkdown")

  if (enableEnrichedMarkdown) {
    return (
      <Flex mb={6}>
        <MarkdownText
          markdown={message}
          variant="sm-display"
          textAlign="center"
          presentLinksModally
        />
      </Flex>
    )
  }

  return (
    <Markdown rules={markdownRules} mb={6}>
      {message}
    </Markdown>
  )
}

const resultEnumToPageName = (result: RegistrationStatus) => {
  let pageName: Schema.PageNames
  switch (result) {
    case RegistrationStatus.RegistrationStatusComplete:
      pageName = Schema.PageNames.BidFlowRegistrationResultConfirmed
      break
    case RegistrationStatus.RegistrationStatusPending:
      pageName = Schema.PageNames.BidFlowRegistrationResultPending
      break
    default:
      pageName = Schema.PageNames.BidFlowRegistrationResultError
  }
  return pageName
}

@screenTrack((props: RegistrationResultProps) => ({
  context_screen: resultEnumToPageName(props.route.params.status),
  context_screen_owner_type: null,
}))
export class RegistrationResult extends React.Component<RegistrationResultProps> {
  backButtonListener?: NativeEventSubscription = undefined

  componentDidMount = () => {
    this.backButtonListener = BackHandler.addEventListener(
      "hardwareBackPress",
      this.handleBackButton
    )
  }

  componentWillUnmount = () => {
    this.backButtonListener?.remove()
  }

  handleBackButton = () => {
    if (
      this.props.route.params.status === RegistrationStatus.RegistrationStatusComplete ||
      this.props.route.params.status === RegistrationStatus.RegistrationStatusPending
    ) {
      dismissModal()
      return true
    } else {
      return false
    }
  }

  render() {
    const { status, needsIdentityVerification } = this.props.route.params
    let title: string
    let msg: string

    switch (status) {
      case RegistrationStatus.RegistrationStatusComplete:
        title = registrationCompleteMessage.title
        msg = registrationCompleteMessage.description
        break
      case RegistrationStatus.RegistrationStatusPending:
        if (needsIdentityVerification) {
          title = registrationPendingDueToUnverifiedStatusMessage.title
          msg = registrationPendingDueToUnverifiedStatusMessage.description
        } else {
          title = registrationPendingMessage.title
          msg = registrationPendingMessage.description
        }
        break
      case RegistrationStatus.RegistrationStatusNetworkError:
        title = registrationNetworkErrorMessage.title
        msg = registrationNetworkErrorMessage.description
        break
      default:
        title = registrationErrorMessage.title
        msg = registrationErrorMessage.description
        break
    }

    return (
      <View style={{ flex: 1 }}>
        <NavigationHeader useXButton onLeftButtonPress={() => dismissModal()} />
        <View style={{ padding: 20 }}>
          <Flex alignItems="center">
            {status !== RegistrationStatus.RegistrationStatusPending && (
              <Icon20 source={Icons[status]} testID="registration-result-icon" />
            )}
            <Title mt={2} mb={4}>
              {title}
            </Title>
            <RegistrationResultMessage message={msg} />
          </Flex>
          <Button
            variant="outline"
            onPress={() => dismissModal()}
            block
            width={100}
            testID="continue-button"
          >
            {status === RegistrationStatus.RegistrationStatusPending
              ? "View works in this sale"
              : "Continue"}
          </Button>
        </View>
      </View>
    )
  }
}
