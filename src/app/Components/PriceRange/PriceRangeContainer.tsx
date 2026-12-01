import { Flex, Histogram, HistogramBarEntity, Input, Spacer } from "@artsy/palette-mobile"
import { parsePriceRange } from "app/Components/ArtworkFilter/Filters/helpers"
import { RecentPriceRanges } from "app/Components/ArtworkFilter/RecentPriceRanges"
import { PriceRangeSlider } from "app/Components/PriceRange/PriceRangeSlider"
import { RANGE_DOT_SIZE } from "app/Components/PriceRange/constants"
import { PriceRange } from "app/Components/PriceRange/types"
import {
  convertToFilterFormatRange,
  getInputValue,
  INVERTED_PRICE_RANGE_ERROR,
  isPriceRangeInverted,
  parseSliderRange,
} from "app/Components/PriceRange/utils"
import React, { useCallback, useEffect, useState } from "react"
import useThrottle from "react-use/lib/useThrottle"

const NUMBERS_REGEX = /^(|\d)+$/

const THROTTLE_DELAY = 60
// Wait for the user to stop typing before showing the inverted range error,
// so it doesn't flash while they type a valid max (e.g. 5 → 50 → 500 → 5000)
const INVERTED_ERROR_DELAY = 500

interface RecentPriceRangeEntity {
  value: string
  isCollectorProfileSources: boolean
}

interface PriceRangeContainerProps {
  filterPriceRange: string // *-*
  histogramBars: HistogramBarEntity[]
  header?: React.ReactNode
  onPriceRangeUpdate: (range: PriceRange) => void
  onRecentPriceRangeSelected?: (isCollectorProfileSources: boolean) => void
  onMultiSliderValuesChangeStart?: () => void
  onMultiSliderValuesChangeFinish?: () => void
}

export const PriceRangeContainer: React.FC<PriceRangeContainerProps> = ({
  filterPriceRange,
  histogramBars,
  header,
  onPriceRangeUpdate,
  onRecentPriceRangeSelected,
  onMultiSliderValuesChangeStart,
  onMultiSliderValuesChangeFinish,
}) => {
  const [range, setRange] = useState(parsePriceRange(filterPriceRange))
  const [sliderValue, setSliderValue] = useState<number[]>([])

  const sliderValueThrottled = useThrottle(sliderValue, THROTTLE_DELAY)

  useEffect(() => {
    setRange(parsePriceRange(filterPriceRange))
  }, [filterPriceRange])

  const updateRange = useCallback(
    (updatedRange: PriceRange) => {
      setRange(updatedRange)
      onPriceRangeUpdate(updatedRange)
    },
    [onPriceRangeUpdate]
  )

  useEffect(() => {
    if (sliderValueThrottled.length) {
      const convertedRange = convertToFilterFormatRange(sliderValueThrottled)
      updateRange(convertedRange)
    }
    // updateRange intentionally omitted: including it causes the effect to re-run when the parent re-renders
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sliderValueThrottled])

  const sliderRange = parseSliderRange(range)
  const [minValue, maxValue] = range
  const isInverted = isPriceRangeInverted(range)
  const [showInvertedError, setShowInvertedError] = useState(isInverted)

  useEffect(() => {
    if (!isInverted) {
      setShowInvertedError(false)
      return
    }

    const timeout = setTimeout(() => setShowInvertedError(true), INVERTED_ERROR_DELAY)
    return () => clearTimeout(timeout)
  }, [isInverted, minValue, maxValue])

  const shouldDisplayHistogram = histogramBars.length > 0

  const handleTextChange = (changedIndex: number) => (value: string) => {
    // Early exit the input update if the value is not a number
    // This was added for the android number-pad keyboard that
    // includes some special characters
    if (!NUMBERS_REGEX.test(value)) {
      return
    }

    const updatedRange = range.map((rangeValue, index) => {
      if (index === changedIndex) {
        if (value === "" || value === "0") {
          return "*"
        }

        return parseInt(value, 10)
      }

      return rangeValue
    })

    updateRange(updatedRange)
  }

  const handleSliderValueChange = (value: number[]) => {
    setSliderValue(value)
  }

  const handleRecentPriceRangeSelected = (priceRange: RecentPriceRangeEntity) => {
    const { value, isCollectorProfileSources } = priceRange
    const selectedRange = parsePriceRange(value)

    updateRange(selectedRange)
    onRecentPriceRangeSelected?.(isCollectorProfileSources)
  }

  return (
    <Flex>
      {!!header && <Flex m={2}>{header}</Flex>}

      <Flex mx={`${20 + RANGE_DOT_SIZE / 2}px`}>
        {!!shouldDisplayHistogram && (
          <Flex mb={2}>
            <Histogram bars={histogramBars} selectedRange={[sliderRange[0], sliderRange[1]]} />
          </Flex>
        )}

        <PriceRangeSlider
          sliderRange={sliderRange}
          onSliderValueChange={handleSliderValueChange}
          onMultiSliderValuesChangeStart={() => {
            onMultiSliderValuesChangeStart?.()
          }}
          onMultiSliderValuesChangeFinish={() => {
            onMultiSliderValuesChangeFinish?.()
          }}
        />
      </Flex>

      <Spacer y={2} />

      <Flex flexDirection="row" mx={2} justifyContent="space-around">
        <Flex flex={1} pr={1}>
          <Input
            title="Min"
            fixedRightPlaceholder="$USD"
            enableClearButton
            keyboardType="number-pad"
            value={getInputValue(minValue)}
            onChangeText={handleTextChange(0)}
            testID="price-min-input"
            accessibilityLabel="Minimum Price Range Input"
          />
        </Flex>
        <Flex flex={1} pl={1}>
          <Input
            title="Max"
            fixedRightPlaceholder="$USD"
            enableClearButton
            keyboardType="number-pad"
            value={getInputValue(maxValue)}
            onChangeText={handleTextChange(1)}
            error={showInvertedError ? INVERTED_PRICE_RANGE_ERROR : undefined}
            testID="price-max-input"
            accessibilityLabel="Maximum Price Range Input"
          />
        </Flex>
      </Flex>
      <Spacer y={2} />

      <RecentPriceRanges selectedRange={range} onSelected={handleRecentPriceRangeSelected} />
    </Flex>
  )
}
