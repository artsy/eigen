import { SellOption, SellOptionCards } from "app/Scenes/Sell/Components/SellOptionCards"

export type SellConditionRating = "FAIR" | "GOOD" | "VERY_GOOD" | "EXCELLENT"

export const CONDITION_RATINGS: SellOption<SellConditionRating>[] = [
  {
    value: "FAIR",
    title: "Fair",
    description: "Some visible wear or light restoration; structurally sound.",
  },
  {
    value: "GOOD",
    title: "Good",
    description: "Light wear or minor flaws; no conservation needed.",
  },
  {
    value: "VERY_GOOD",
    title: "Very Good",
    description: "Minor, expected wear consistent with age; no conservation needed.",
  },
  {
    value: "EXCELLENT",
    title: "Excellent",
    description: "No visible wear; in original, pristine condition.",
  },
]

export const isSellConditionRating = (
  value: string | null | undefined
): value is SellConditionRating => CONDITION_RATINGS.some((rating) => rating.value === value)

interface SellConditionRatingPickerProps {
  value: SellConditionRating | null
  onChange: (rating: SellConditionRating) => void
}

export const SellConditionRatingPicker: React.FC<SellConditionRatingPickerProps> = ({
  value,
  onChange,
}) => <SellOptionCards options={CONDITION_RATINGS} value={value} onChange={onChange} />
