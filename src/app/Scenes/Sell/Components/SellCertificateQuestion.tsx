import { HelpIcon } from "@artsy/icons/native"
import { Flex, Text, Touchable } from "@artsy/palette-mobile"
import { SellCertificateInfoBottomSheet } from "app/Scenes/Sell/Components/SellCertificateInfoBottomSheet"
import { SellOption, SellOptionCards } from "app/Scenes/Sell/Components/SellOptionCards"
import { SellConditionStore } from "app/Scenes/Sell/State/SellConditionStore"
import { useState } from "react"

type CertificateAnswer = "YES" | "NO"

const CERTIFICATE_OPTIONS: SellOption<CertificateAnswer>[] = [
  {
    value: "YES",
    title: "Yes",
    description: "I have the certificate and will ship it with the work.",
  },
  { value: "NO", title: "No", description: "I don’t have the certificate." },
]

const toAnswer = (hasCertificate: boolean | null): CertificateAnswer | null =>
  hasCertificate === null ? null : hasCertificate ? "YES" : "NO"

/** Step 2’s certificate question. Gravity requires an answer before a work can sell. */
export const SellCertificateQuestion: React.FC = () => {
  const hasCertificate = SellConditionStore.useStoreState((state) => state.hasCertificate)
  const setHasCertificate = SellConditionStore.useStoreActions(
    (actions) => actions.setHasCertificate
  )
  const [showInfo, setShowInfo] = useState(false)

  return (
    <Flex pt={4} gap={1}>
      <Flex px={2} flexDirection="row" alignItems="center" gap={0.5}>
        <Text variant="sm" style={{ flexShrink: 1 }}>
          Do you have a Certificate of Authenticity for the work?
        </Text>
        <Touchable
          accessibilityRole="button"
          accessibilityLabel="About the Certificate of Authenticity"
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          onPress={() => setShowInfo(true)}
        >
          <HelpIcon fill="mono60" />
        </Touchable>
      </Flex>

      <SellOptionCards
        options={CERTIFICATE_OPTIONS}
        value={toAnswer(hasCertificate)}
        onChange={(answer) => setHasCertificate(answer === "YES")}
      />

      <SellCertificateInfoBottomSheet visible={showInfo} onDismiss={() => setShowInfo(false)} />
    </Flex>
  )
}
