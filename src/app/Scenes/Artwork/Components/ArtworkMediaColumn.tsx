import { Flex } from "@artsy/palette-mobile"
import { useScreenDimensions } from "app/utils/hooks"
import { useState } from "react"
import { Size } from "./ImageCarousel/geometry"

/** In a window that is almost square the picture keeps its dots and buttons close instead of filling the height */
const MAX_HEIGHT_TO_WIDTH = 1.25

interface ArtworkMediaColumnProps {
  /** What stays at the bottom of the column, under the picture */
  footer: React.ReactNode
  width: number
  /** Gets the room that is left for the picture */
  children: (room: Size) => React.ReactNode
}

/** The artwork's picture in a column of its own, next to the page instead of on top of it */
export const ArtworkMediaColumn: React.FC<ArtworkMediaColumnProps> = ({
  footer,
  width,
  children,
}) => {
  const { safeAreaInsets } = useScreenDimensions()
  const [height, setHeight] = useState(0)

  return (
    <Flex
      width={width}
      pb={`${safeAreaInsets.bottom}px`}
      justifyContent="center"
      testID="artwork-media-column"
    >
      <Flex
        flex={1}
        maxHeight={width * MAX_HEIGHT_TO_WIDTH}
        my={2}
        justifyContent="center"
        onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
        testID="artwork-media-column-picture"
      >
        {height > 0 && children({ width, height })}
      </Flex>
      <Flex alignItems="center" pb={2}>
        {footer}
      </Flex>
    </Flex>
  )
}
