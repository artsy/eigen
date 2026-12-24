import { useScreenDimensions } from "app/utils/hooks"
import { isTablet } from "react-native-device-info"
import { Size } from "./geometry"

export interface CardSizeProps {
  cardHeight: number
  /** Set it when the carousel is narrower than the screen: pictures then fit cardWidth x cardHeight */
  cardWidth?: number
}

/** The most room a picture can take in the carousel */
export const useCardBoundingBox = ({ cardHeight, cardWidth }: CardSizeProps): Size => {
  const { width: screenWidth } = useScreenDimensions()

  if (cardWidth) {
    return { width: cardWidth, height: cardHeight }
  }

  return { width: screenWidth, height: isTablet() ? 460 : cardHeight }
}
