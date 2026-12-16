import { Flex, Text } from "@artsy/palette-mobile"
import { SellOption, SellOptionCards } from "app/Scenes/Sell/Components/SellOptionCards"
import {
  SellCourierHandoff,
  SellLocationStore,
  SellPackaging,
  SellPacker,
} from "app/Scenes/Sell/State/SellLocationStore"

const NO_PREFERENCE_DESCRIPTION = "Either option works for you."

export const PACKAGING_OPTIONS: SellOption<SellPackaging>[] = [
  { value: "FRAMED", title: "Framed", description: "Sold and shipped framed." },
  {
    value: "ROLLED",
    title: "Rolled",
    description: "Removed from the frame and shipped in a tube.",
  },
  { value: "NO_PREFERENCE", title: "Open to both", description: NO_PREFERENCE_DESCRIPTION },
]

export const PACKER_OPTIONS: SellOption<SellPacker>[] = [
  {
    value: "SELLER",
    title: "I’ll pack it",
    description: "You pack the work securely.",
    tag: "Often sells faster",
  },
  {
    value: "COURIER",
    title: "Courier packs",
    description: "The courier packs the work for you.",
  },
  { value: "NO_PREFERENCE", title: "Open to both", description: NO_PREFERENCE_DESCRIPTION },
]

export const COURIER_HANDOFF_OPTIONS: SellOption<SellCourierHandoff>[] = [
  {
    value: "SELLER_DROPOFF",
    title: "I’ll drop off to courier",
    description: "Bring the packed work to a courier.",
    tag: "Saves on shipping",
  },
  {
    value: "COURIER_PICKUP",
    title: "Courier needs to collect",
    description: "A courier collects the artwork from your location.",
  },
  { value: "NO_PREFERENCE", title: "Open to both", description: NO_PREFERENCE_DESCRIPTION },
]

/** Locked until the location is complete, then each question waits for the one before it */
export const SellShippingQuestions: React.FC = () => {
  const { address, packaging, packer, courierHandoff } = SellLocationStore.useStoreState(
    (state) => state
  )
  const { setPackaging, setPacker, setCourierHandoff } = SellLocationStore.useStoreActions(
    (actions) => actions
  )
  const disabled = !address

  return (
    <Flex gap={4}>
      <SellShippingQuestion
        question="How will this be packed?"
        options={PACKAGING_OPTIONS}
        value={packaging}
        onChange={setPackaging}
        disabled={disabled}
      />
      <SellShippingQuestion
        question="Who will be packing the work?"
        options={PACKER_OPTIONS}
        value={packer}
        onChange={setPacker}
        disabled={disabled || !packaging}
      />
      <SellShippingQuestion
        question="How will the work get to its buyer?"
        options={COURIER_HANDOFF_OPTIONS}
        value={courierHandoff}
        onChange={setCourierHandoff}
        disabled={disabled || !packaging || !packer}
      />
    </Flex>
  )
}

interface SellShippingQuestionProps<T extends string> {
  question: string
  options: SellOption<T>[]
  value: T | null
  onChange: (value: T) => void
  disabled: boolean
}

const SellShippingQuestion = <T extends string>({
  question,
  options,
  value,
  onChange,
  disabled,
}: SellShippingQuestionProps<T>) => (
  <Flex gap={1} opacity={disabled ? 0.3 : 1}>
    <Text variant="sm" px={2}>
      {question}
    </Text>
    <SellOptionCards options={options} value={value} onChange={onChange} disabled={disabled} />
  </Flex>
)
