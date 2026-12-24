import { Flex, ImageSkeleton, Join, Spacer } from "@artsy/palette-mobile"
import { CARD_HEIGHT } from "app/Scenes/Artwork/Components/ArtworkHeader"
import { ArtworkMediaColumn } from "app/Scenes/Artwork/Components/ArtworkMediaColumn"
import { Size } from "app/Scenes/Artwork/Components/ImageCarousel/geometry"
import { useImagePlaceholder } from "app/Scenes/Artwork/helpers"
import { useTwoColumns } from "app/Scenes/Artwork/hooks/useTwoColumns"
import { BLURHASH_DECODE_ASYNC } from "app/utils/blurhashDecodeAsync"
import { useScreenDimensions } from "app/utils/hooks"
import { PlaceholderBox, PlaceholderText, RandomNumberGenerator } from "app/utils/placeholders"
import { times } from "lodash"
import { useMemo } from "react"

interface AboveTheFoldPlaceholderProps {
  artworkID?: string
}

const ArtworkActionsPlaceholder = () => {
  return (
    <Flex flexDirection="row" justifyContent="center">
      <PlaceholderBox width={200} height={22} />
    </Flex>
  )
}

const ArtworkDetailPlaceholderText = () => {
  const length = useMemo(() => {
    const rng = new RandomNumberGenerator(Math.random())

    return rng.next({
      from: 0.2,
      to: 1,
    })
  }, [])

  return <PlaceholderText flex={length} height={20} />
}

const ArtworkDetailsPlaceholder = () => {
  return (
    <Join separator={<Spacer y={1} />}>
      {times(10).map((index) => (
        <Flex key={`detail-row-${index}`} flexDirection="row">
          <PlaceholderText width={128} height={20} />
          <Spacer x={2} />
          <ArtworkDetailPlaceholderText />
        </Flex>
      ))}
    </Join>
  )
}

const PicturePlaceholder: React.FC<{ artworkID?: string; room?: Size }> = ({ artworkID, room }) => {
  const { width, height, blurhash } = useImagePlaceholder(artworkID, room)

  return (
    <Flex mx="auto" py={room ? 0 : 2} height={room?.height ?? CARD_HEIGHT} justifyContent="center">
      <ImageSkeleton
        dimensions={{ width, height }}
        blurhash={blurhash}
        blurhashDecodeAsync={BLURHASH_DECODE_ASYNC}
      />
    </Flex>
  )
}

const ArtworkTextPlaceholder = () => {
  return (
    <>
      {/* Artist name */}
      <PlaceholderText width={100} height={30} />

      {/* Artwork tombstone details */}
      <PlaceholderText width={250} height={26} />

      <Spacer y={4} />

      {/* Artwork details */}
      <ArtworkDetailsPlaceholder />
    </>
  )
}

export const AboveTheFoldPlaceholder: React.FC<AboveTheFoldPlaceholderProps> = ({ artworkID }) => {
  const { width } = useScreenDimensions()
  const hasTwoColumns = useTwoColumns()

  if (hasTwoColumns) {
    return (
      <Flex flex={1} flexDirection="row">
        <ArtworkMediaColumn width={width / 2} footer={<ArtworkActionsPlaceholder />}>
          {(room) => <PicturePlaceholder artworkID={artworkID} room={room} />}
        </ArtworkMediaColumn>

        <Flex flex={1} px={2} pt={2}>
          <ArtworkTextPlaceholder />
        </Flex>
      </Flex>
    )
  }

  return (
    <Flex flex={1} pt={2}>
      <PicturePlaceholder artworkID={artworkID} />

      <Spacer y={4} />

      {/* Content */}
      <Flex px={2}>
        {/* save/share buttons */}
        <ArtworkActionsPlaceholder />

        <Spacer y={4} />

        <ArtworkTextPlaceholder />
      </Flex>
    </Flex>
  )
}
