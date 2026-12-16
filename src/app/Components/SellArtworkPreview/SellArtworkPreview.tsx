import { Flex, Image, Text } from "@artsy/palette-mobile"
import { SellChannelChip } from "app/Components/SellChannelChip/SellChannelChip"
import { ReactNode } from "react"

interface SellArtworkPreviewProps {
  imageURL: string | null | undefined
  /** Width of the thumbnail in points */
  thumbnailSize: number
  /** Width over height of the thumbnail. Square when missing. */
  aspectRatio?: number | null
  blurhash?: string | null
  artistNames: string | null | undefined
  title: string | null | undefined
  date?: string | null
  titleNumberOfLines?: number
  /** A line under the title. A string is shown as plain text. */
  status?: ReactNode
  channel: string | null | undefined
  /** Shows the channel above the artist instead of under the status */
  channelAbove?: boolean
}

/** A work as shown across the sell flow and My Collection listings: thumbnail, artist, title, status and channel */
export const SellArtworkPreview: React.FC<SellArtworkPreviewProps> = ({
  imageURL,
  thumbnailSize,
  aspectRatio,
  blurhash,
  artistNames,
  title,
  date,
  titleNumberOfLines,
  status,
  channel,
  channelAbove,
}) => {
  const ratio = aspectRatio || 1

  return (
    <Flex flexDirection="row" gap={1}>
      {imageURL ? (
        <Image src={imageURL} width={thumbnailSize} aspectRatio={ratio} blurhash={blurhash} />
      ) : (
        <Flex width={thumbnailSize} height={thumbnailSize / ratio} bg="mono10" />
      )}

      <Flex flex={1} gap={0.5}>
        {!!channelAbove && <SellChannelChip channel={channel} />}

        <Text variant="sm-display">{artistNames}</Text>

        <Text variant="sm" color="mono60" numberOfLines={titleNumberOfLines}>
          {title}
          {date ? `, ${date}` : ""}
        </Text>

        {typeof status === "string" ? !!status && <Text variant="xs">{status}</Text> : status}

        {!channelAbove && <SellChannelChip channel={channel} />}
      </Flex>
    </Flex>
  )
}
