import { Text, TextProps } from "@artsy/palette-mobile"
import { Time } from "app/utils/getTimer"
import { getTimerInfo } from "app/utils/saleTime"
import { Duration } from "luxon"
import React from "react"
import { CountdownTimerProps } from "./CountdownTimer"

const padWithZero = (number: number) => number.toString().padStart(2, "0")

export const durationSections = (duration: Duration, labels: [string, string, string, string]) => {
  const d = duration.shiftTo("days", "hours", "minutes", "seconds")
  return [
    {
      time: padWithZero(Math.floor(d.days)),
      label: labels[0],
    },
    {
      time: padWithZero(Math.floor(d.hours)),
      label: labels[1],
    },
    {
      time: padWithZero(Math.floor(d.minutes)),
      label: labels[2],
    },
    {
      time: padWithZero(Math.floor(d.seconds)),
      label: labels[3],
    },
  ]
}

interface SimpleTickerProps extends TextProps {
  duration: CountdownTimerProps["duration"]
  separator: string
}

export const SimpleTicker: React.FC<SimpleTickerProps> = ({ duration, separator, ...rest }) => {
  const sections = duration ? durationSections(duration, ["d", "h", "m", "s"]) : []
  return (
    <Text accessibilityLabel="Simple Ticker" {...rest}>
      {sections
        .map(({ time, label }, idx) =>
          idx < sections.length - 1 ? time + label + separator : time + label
        )
        .join("")}
    </Text>
  )
}

interface ModernTickerProps extends TextProps {
  duration: CountdownTimerProps["duration"]
  hasStarted?: boolean
  isExtended?: boolean
}

export const ModernTicker: React.FC<ModernTickerProps> = ({
  duration,
  hasStarted,
  isExtended,
  ...rest
}) => {
  if (!duration) {
    return null
  }
  const shifted = duration.shiftTo("days", "hours", "minutes", "seconds")
  const time: Time = {
    days: duration.as("days").toString(),
    hours: shifted.hours.toString(),
    minutes: shifted.minutes.toString(),
    seconds: shifted.seconds.toString(),
  }
  const timerInfo = getTimerInfo(time, { hasStarted, isExtended })

  return (
    <Text color={timerInfo.color} accessibilityLabel="Modern Ticker" {...rest}>
      {timerInfo.copy}
    </Text>
  )
}
