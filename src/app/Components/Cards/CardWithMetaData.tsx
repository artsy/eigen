import {
  Box,
  Flex,
  Image,
  Screen,
  SkeletonBox,
  SkeletonText,
  Spacer,
  Text,
  useScreenDimensions,
  useSpace,
  useTheme,
} from "@artsy/palette-mobile"
import { FlashList, FlashListProps } from "@shopify/flash-list"
import { CARD_WIDTH } from "app/Components/CardRail/CardRailCard"
import { RouterLink } from "app/system/navigation/RouterLink"
import { goBack } from "app/system/navigation/navigate"
import {
  PlaceholderBox,
  ProvidePlaceholderContext,
  RandomWidthPlaceholderText,
} from "app/utils/placeholders"
import { clamp, times } from "lodash"
import { FlatList, GestureResponderEvent, useWindowDimensions } from "react-native"
import Animated from "react-native-reanimated"

export const CARD_IMAGE_WIDTH = 295
export const CARD_IMAGE_HEIGHT = 230
const MIN_COLUMN_WIDTH = 320

interface CardWithMetaDataProps {
  isFluid?: boolean
  href: string | null | undefined
  imageURL?: string | null | undefined
  imageComponent?: React.ReactNode
  title: string | null | undefined
  subtitle: string | null | undefined
  tag: string | null | undefined
  onPress?: (event: GestureResponderEvent) => void
  testId?: string
  // Rendered beside the title block, outside the card's RouterLink so it can be
  // pressed independently (e.g. a follow/save button).
  actionElement?: React.ReactNode
}

export const CardWithMetaData: React.FC<CardWithMetaDataProps> = (props) => {
  const { isFluid, href, imageURL, title, subtitle, tag, onPress, imageComponent, actionElement } =
    props
  const numColumns = useNumColumns()

  const { space } = useTheme()
  const { width } = useWindowDimensions()

  const cardWidth = isFluid
    ? width / numColumns - 2 * space(2)
    : imageComponent
      ? CARD_WIDTH
      : CARD_IMAGE_WIDTH

  return (
    <Flex width={cardWidth}>
      <RouterLink onPress={onPress} testID="article-card" to={href}>
        <Flex width={cardWidth} overflow="hidden">
          {!!imageURL ? (
            isFluid ? (
              <Image
                src={imageURL}
                // aspect ratio is fixed to 1.33 to match the old image aspect ratio
                aspectRatio={1.33}
                width={cardWidth}
              />
            ) : (
              <Image src={imageURL} width={CARD_IMAGE_WIDTH} height={CARD_IMAGE_HEIGHT} />
            )
          ) : !!imageComponent ? (
            imageComponent
          ) : (
            <Box height={CARD_IMAGE_HEIGHT} width={CARD_IMAGE_WIDTH} />
          )}
        </Flex>
      </RouterLink>

      <Spacer y={1} />

      <Flex flexDirection="row" alignItems="flex-start" justifyContent="space-between">
        <Flex flex={1}>
          <RouterLink onPress={onPress} to={href}>
            {!!title && (
              <Text numberOfLines={2} ellipsizeMode="tail" variant="sm-display" mb={0.5}>
                {title}
              </Text>
            )}
            {!!subtitle && (
              <Text color="mono60" variant="xs">
                {subtitle}
              </Text>
            )}
            {!!tag && (
              <Text color="mono100" variant="xs">
                {tag}
              </Text>
            )}
          </RouterLink>
        </Flex>
        {!!actionElement && <Flex ml={1}>{actionElement}</Flex>}
      </Flex>
    </Flex>
  )
}

export const CardWithMetaDataSkeleton: React.FC = () => {
  return (
    <Flex width={CARD_IMAGE_WIDTH} overflow="hidden">
      <SkeletonBox height={CARD_IMAGE_HEIGHT} width={CARD_IMAGE_WIDTH} />
      <Spacer y={1} />
      <SkeletonText variant="sm-display" mb={0.5}>
        Example title
      </SkeletonText>
      <SkeletonText variant="xs">Example subtitle</SkeletonText>
      <SkeletonText variant="xs">Berlin • Oct 8-Nov 9</SkeletonText>
    </Flex>
  )
}

interface CardsWithMetaDataListPlaceholderProps {
  title?: string
  testID?: string
}

export const CardsWithMetaDataListPlaceholder: React.FC<CardsWithMetaDataListPlaceholderProps> = ({
  title = "Artsy Editorial",
  testID,
}) => {
  const numColumns = useNumColumns()

  return (
    <Screen>
      {/* IMPORTANT: use a non animated header inside placeholders due to a bug that never
      lets suspense resolve when used with an animated header and resulting on a blank screen. */}
      <Screen.Header onBack={goBack} title="" />
      <Screen.Body fullwidth>
        <ProvidePlaceholderContext>
          <Flex testID={testID} flexDirection="column" justifyContent="space-between" height="100%">
            <FlatList
              numColumns={numColumns}
              key={`${numColumns}`}
              ListHeaderComponent={() => <ListHeader title={title} />}
              data={times(6)}
              keyExtractor={(item) => `${item}-${numColumns}`}
              renderItem={({ item }) => {
                return (
                  <CardWithMetaDataListItem index={item} key={item}>
                    <PlaceholderBox aspectRatio={1.33} width="100%" marginBottom={10} />
                    <RandomWidthPlaceholderText minWidth={50} maxWidth={100} marginTop={1} />
                    <RandomWidthPlaceholderText
                      height={18}
                      minWidth={200}
                      maxWidth={200}
                      marginTop={1}
                    />
                    <RandomWidthPlaceholderText minWidth={100} maxWidth={100} marginTop={1} />
                    <Spacer y={2} />
                  </CardWithMetaDataListItem>
                )
              }}
              ItemSeparatorComponent={() => <Spacer y={4} />}
              onEndReachedThreshold={1}
            />
          </Flex>
        </ProvidePlaceholderContext>
      </Screen.Body>
    </Screen>
  )
}

const ListHeader = ({ title = "" }) => (
  <Text mx={2} variant="lg-display" mb={2}>
    {title}
  </Text>
)

// Unlike a FlatList, it can change its number of columns without starting over at the top
const AnimatedFlashList = Animated.createAnimatedComponent(FlashList) as unknown as typeof FlashList

interface CardsWithMetaDataListProps<T>
  extends Omit<FlashListProps<T>, "numColumns" | "onScroll" | "renderItem"> {
  keyExtractor: (item: T, index: number) => string
  renderCard: (item: T) => React.ReactElement
}

export const CardsWithMetaDataList = <T,>({
  keyExtractor,
  renderCard,
  ...rest
}: CardsWithMetaDataListProps<T>) => {
  const numColumns = useNumColumns()
  const { scrollHandler } = Screen.useListenForScreenScroll()

  return (
    <AnimatedFlashList
      // FlashList keeps the first card in sight in place, so it would hide new ones above it after
      // a refresh. With a new first card the list starts over at the top
      key={rest.data?.length ? keyExtractor(rest.data[0], 0) : undefined}
      keyExtractor={keyExtractor}
      numColumns={numColumns}
      renderItem={({ item, index }) => (
        // The key gives every card its own state, for example whether its page is already prefetched
        <CardWithMetaDataListItem key={keyExtractor(item, index)} index={index}>
          {renderCard(item)}
        </CardWithMetaDataListItem>
      )}
      ItemSeparatorComponent={() => <Spacer y={4} />}
      onScroll={scrollHandler}
      {...rest}
    />
  )
}

interface CardWithMetaDataListItemProps {
  index: number
}

export const CardWithMetaDataListItem: React.FC<
  React.PropsWithChildren<CardWithMetaDataListItemProps>
> = ({ children, index }) => {
  const space = useSpace()
  const numColumns = useNumColumns()

  // The same room at the sides and between the columns, shared so that every column is as wide
  const column = index % numColumns
  const marginLeft = space(2) * (1 - column / numColumns)
  const marginRight = (space(2) * (column + 1)) / numColumns

  return (
    <Flex flex={1 / numColumns} flexDirection="row" style={{ marginLeft, marginRight }}>
      <Flex flex={1}>{children}</Flex>
    </Flex>
  )
}

/** As many columns as the page has room for, up to three */
export const useNumColumns = () => {
  const space = useSpace()
  const { width } = useScreenDimensions()

  return clamp(Math.floor((width - space(2)) / (MIN_COLUMN_WIDTH + space(2))), 1, 3)
}
