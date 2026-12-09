import { ChevronSmallDownIcon, ChevronSmallUpIcon } from "@artsy/icons/native"
import { Flex, Image, Text, Touchable } from "@artsy/palette-mobile"
import { useState } from "react"

const THUMBNAIL_SIZE = 36

export interface SellUnavailableWork {
  internalID: string
  artistNames: string | null | undefined
  title: string | null | undefined
  thumbnail: { url: string | null | undefined } | null | undefined
}

/** The works Artsy can’t sell yet, on step 1’s results, collapsed until the seller opens it */
export const SellUnavailableWorks: React.FC<{ works: readonly SellUnavailableWork[] }> = ({
  works,
}) => {
  const [expanded, setExpanded] = useState(false)
  const Chevron = expanded ? ChevronSmallUpIcon : ChevronSmallDownIcon

  return (
    <Flex borderWidth={1} borderColor="mono10" borderRadius={4} px={2} py="15px" gap={1}>
      <Touchable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}
      >
        <Flex flexDirection="row" alignItems="center" justifyContent="space-between">
          <Text variant="xs" weight="medium">
            Not able to sell today
          </Text>
          <Chevron fill="mono100" />
        </Flex>
      </Touchable>

      {!!expanded && (
        <>
          <Text variant="xs" color="mono60">
            {works.length === 1
              ? "We can’t help with this work yet, but we’re working on it."
              : "We can’t help with these works yet, but we’re working on it."}
          </Text>

          {works.map((work) => (
            <Flex
              key={work.internalID}
              flexDirection="row"
              alignItems="center"
              gap={1}
              opacity={0.5}
            >
              {work.thumbnail?.url ? (
                <Image src={work.thumbnail.url} width={THUMBNAIL_SIZE} height={THUMBNAIL_SIZE} />
              ) : (
                <Flex width={THUMBNAIL_SIZE} height={THUMBNAIL_SIZE} bg="mono10" />
              )}
              <Flex flex={1}>
                <Text variant="xs" numberOfLines={1}>
                  {work.artistNames}
                </Text>
                <Text variant="xxs" color="mono60" numberOfLines={1}>
                  {work.title}
                </Text>
              </Flex>
            </Flex>
          ))}

          <Flex pt={1} gap={0.5}>
            <Text variant="xs" weight="medium">
              Why can’t Artsy help with every work?
            </Text>
            <Text variant="xs" color="mono60">
              We review each work individually against the ways we can sell today. Some works aren’t
              a good fit for these yet, and we’re adding support for more over time.
            </Text>
          </Flex>

          <Flex pt={1} gap={0.5}>
            <Text variant="xs" weight="medium">
              What can Artsy support?
            </Text>
            <Text variant="xs" color="mono60">
              Unique works valued under US$20,000.
            </Text>
          </Flex>
        </>
      )}
    </Flex>
  )
}
