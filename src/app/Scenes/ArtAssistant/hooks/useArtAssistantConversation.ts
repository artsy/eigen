import {
  ArtAssistantTurnFailed,
  SentArtAssistantMessage,
  TappedArtAssistantVoiceInput,
} from "@artsy/cohesion"
import {
  AIAgentActivity,
  AIAgentDisplayedSectionInput,
  AIAgentImageInput,
  AIAgentMessageInput,
  useArtAssistantConversationAgentTurnSubscription,
  useArtAssistantConversationAgentTurnSubscription$data,
  useArtAssistantConversationAgentTurnSubscription$variables,
} from "__generated__/useArtAssistantConversationAgentTurnSubscription.graphql"
import { useArtAssistantConversationFeedbackMutation } from "__generated__/useArtAssistantConversationFeedbackMutation.graphql"
import { ART_ASSISTANT_SUPPORTED_SECTIONS } from "app/Scenes/ArtAssistant/Components/ArtAssistantResponseSection"
import { useArtAssistantTracking } from "app/Scenes/ArtAssistant/hooks/useArtAssistantTracking"
import {
  ArtAssistantFeedbackRating,
  ArtAssistantImage,
  ArtAssistantMessage,
  ArtAssistantSection,
} from "app/Scenes/ArtAssistant/types"
import {
  ART_ASSISTANT_ERRORS,
  ART_ASSISTANT_MAX_HISTORY_MESSAGES,
  ArtAssistantErrorKind,
  ArtAssistantTurnFailure,
  artAssistantErrorKindForStopReason,
  artAssistantErrorKindForStreamError,
  reportArtAssistantTurnFailure,
} from "app/Scenes/ArtAssistant/utils/artAssistantErrors"
import { getArtAssistantItems } from "app/Scenes/ArtAssistant/utils/artAssistantItems"
import { GlobalStore } from "app/store/GlobalStore"
import { metaphysicsSubscriptionErrorStatus } from "app/system/relay/helpers/metaphysicsSubscriptionError"
import { useCallback, useEffect, useRef, useState } from "react"
import { graphql, requestSubscription, useMutation, useRelayEnvironment } from "react-relay"
import { v4 as uuid } from "uuid"

type AssistantMessage = Extract<ArtAssistantMessage, { role: "assistant" }>
type NormalizedAgentEvent = NonNullable<
  useArtAssistantConversationAgentTurnSubscription$data["aiAgentTurn"]
>
type TerminalAgentEvent = Extract<NormalizedAgentEvent, { __typename: "AIAgentTurnComplete" }>

export interface ActiveTurn {
  message: AssistantMessage
  didReceiveTerminalEvent: boolean
}

const ACTIVITY_COPY: Record<Exclude<AIAgentActivity, "%future added value">, string> = {
  THINKING: "Thinking...",
  SEARCHING_ARTWORKS: "Searching artworks...",
  SEARCHING_ARTISTS: "Searching artists...",
  SEARCHING_SHOWS: "Searching shows...",
  SEARCHING_FAIRS: "Searching fairs...",
  FINDING_RECOMMENDATIONS: "Finding recommendations...",
  LOADING_ARTWORK_DETAILS: "Loading artwork details...",
  LOOKING_AT_IMAGE: "Looking at image...",
  SEARCHING_ARTSY: "Searching Artsy...",
}

export const ART_ASSISTANT_TURN_IDLE_TIMEOUT_MS = 120_000

const agentTurnSubscription = graphql`
  subscription useArtAssistantConversationAgentTurnSubscription($input: AIAgentTurnInput!) {
    aiAgentTurn(input: $input) {
      __typename

      ... on AIAgentTextDelta {
        text
      }

      ... on AIAgentToolCall {
        activity
      }

      ... on AIAgentToolResult {
        ok
      }

      ... on AIAgentTurnComplete {
        message
        stopReason
        toolCallCount

        sections {
          __typename

          ... on AIAgentArtworksSection {
            artworks {
              internalID
            }
          }

          ... on AIAgentArtistsSection {
            artists {
              internalID
            }
          }
        }

        artworks {
          internalID
        }
        suggestedReplies {
          text
        }
        feedbackID
      }
    }
  }
`

const feedbackMutation = graphql`
  mutation useArtAssistantConversationFeedbackMutation($input: CreateAIAgentFeedbackInput!) {
    createAIAgentFeedback(input: $input) {
      success
    }
  }
`

interface FeedbackVote {
  rating: ArtAssistantFeedbackRating
  conversationID: string
}

interface FeedbackState {
  saved?: ArtAssistantFeedbackRating
  saving: boolean
  next?: FeedbackVote
}

export const useArtAssistantConversation = () => {
  const environment = useRelayEnvironment()
  const [commitFeedback] =
    useMutation<useArtAssistantConversationFeedbackMutation>(feedbackMutation)
  const {
    trackAddImageTapped,
    trackFeedbackTapped,
    trackMessageSent,
    trackNewChat,
    trackResponseReceived,
    trackSuggestedReplyTapped,
    trackTurnFailed,
    trackVoiceInputTapped,
  } = useArtAssistantTracking()
  const userID = GlobalStore.useAppState((state) => state.auth.userID)
  const authenticationToken = GlobalStore.useAppState((state) => state.auth.userAccessToken)
  const [messages, setMessages] = useState<ArtAssistantMessage[]>([])
  const [isResponding, setIsResponding] = useState(false)
  const isRespondingRef = useRef(false)
  const conversationID = useRef(uuid())
  const activeSubscription = useRef<ReturnType<typeof requestSubscription> | null>(null)
  const responseTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const messagesRef = useRef(messages)
  // Per message: the vote that saved, whether one is saving, and the latest tap waiting for it.
  const feedback = useRef<Record<string, FeedbackState>>({})

  messagesRef.current = messages

  const abort = useCallback(() => {
    activeSubscription.current?.dispose()
    activeSubscription.current = null

    if (responseTimeout.current) {
      clearTimeout(responseTimeout.current)
      responseTimeout.current = null
    }
  }, [])

  useEffect(() => abort, [abort])

  const startNewConversation = useCallback(() => {
    const discardedMessages = messagesRef.current

    if (discardedMessages.length > 0) {
      trackNewChat(conversationID.current, discardedMessages.length)
    }

    abort()
    conversationID.current = uuid()
    feedback.current = {}
    messagesRef.current = []
    isRespondingRef.current = false
    setMessages([])
    setIsResponding(false)
  }, [abort, trackNewChat])

  const submit = useCallback(
    (
      prompt: string,
      options?: { type?: SentArtAssistantMessage["type"]; image?: ArtAssistantImage }
    ) => {
      const text = prompt.trim()
      const image = options?.image

      // An attached image is a complete question on its own, so the text may be empty.
      if ((!text && !image) || isRespondingRef.current) {
        return
      }

      const startedAt = Date.now()
      const previousMessages = messagesRef.current
      const history = toHistory(previousMessages)
      const userMessage: ArtAssistantMessage = {
        id: uuid(),
        role: "user",
        text,
        ...(image ? { image } : {}),
      }
      const assistantMessage: AssistantMessage = {
        id: uuid(),
        role: "assistant",
        text: "",
        phase: "responding",
        activity: ACTIVITY_COPY.THINKING,
      }
      let activeTurn: ActiveTurn = {
        message: assistantMessage,
        didReceiveTerminalEvent: false,
      }
      const trackFailure = (
        outcome: ArtAssistantTurnFailed["outcome"],
        failure: { error?: unknown; stopReason?: string } = {}
      ) =>
        trackTurnFailed({
          conversationID: conversationID.current,
          durationMs: Date.now() - startedAt,
          errorStatus: metaphysicsSubscriptionErrorStatus(failure.error),
          messageID: assistantMessage.id,
          outcome,
          promptMessageID: userMessage.id,
          stopReason: failure.stopReason,
        })

      // Metaphysics would reject this turn, so nothing is sent and nothing is reported.
      if (history.length > ART_ASSISTANT_MAX_HISTORY_MESSAGES) {
        activeTurn = failActiveTurn(activeTurn, "conversation_limit")
        setMessages([...previousMessages, userMessage, activeTurn.message])
        return
      }

      isRespondingRef.current = true
      setIsResponding(true)
      setMessages([...previousMessages, userMessage, assistantMessage])

      trackMessageSent({
        conversationID: conversationID.current,
        hasImage: !!image,
        message: text,
        messageID: userMessage.id,
        messageIndex: previousMessages.filter((message) => message.role === "user").length,
        type: options?.type ?? "typed",
      })

      const updateAssistant = (nextTurn: ActiveTurn) => {
        const previousMessage = activeTurn.message

        activeTurn = nextTurn

        // Events that do not change the rendered message should not re-render the whole list.
        if (nextTurn.message === previousMessage) {
          return
        }

        setMessages((current) =>
          current.map((message) =>
            message.id === assistantMessage.id ? activeTurn.message : message
          )
        )
      }

      if (!userID || !authenticationToken) {
        updateAssistant(failActiveTurn(activeTurn, "generic"))
        trackFailure("unauthenticated")
        isRespondingRef.current = false
        setIsResponding(false)
        return
      }

      const input = {
        conversationID: conversationID.current,
        message: text,
        ...(image ? { image: toImageInput(image) } : {}),
        history,
        supportedSections: ART_ASSISTANT_SUPPORTED_SECTIONS,
      }
      const variables: useArtAssistantConversationAgentTurnSubscription$variables = { input }

      abort()

      let didFinish = false
      let subscription: ReturnType<typeof requestSubscription> | null = null
      let timeout: ReturnType<typeof setTimeout> | null = null

      const finish = () => {
        if (didFinish) {
          return
        }

        didFinish = true

        if (activeSubscription.current === subscription) {
          activeSubscription.current = null
        }

        if (timeout) {
          clearTimeout(timeout)
        }

        if (responseTimeout.current === timeout) {
          responseTimeout.current = null
        }

        setIsResponding(false)
        isRespondingRef.current = false
      }

      const reportFailure = (failure: Omit<ArtAssistantTurnFailure, "conversationID">) => {
        reportArtAssistantTurnFailure({ ...failure, conversationID: input.conversationID })
        trackFailure(failure.outcome, failure)
      }

      const finishTurn = () => {
        // `subscription` is still null when the payload arrived synchronously; the caller
        // disposes in that case, guided by `didFinish`.
        subscription?.dispose()
        finish()
      }

      const failIdleTurn = () => {
        subscription?.dispose()

        if (activeTurn.didReceiveTerminalEvent) {
          finish()
          return
        }

        reportFailure({ outcome: "idle_timeout" })
        updateAssistant(failActiveTurn(activeTurn, "timeout"))
        finish()
      }

      // A turn can legitimately run for minutes while the agent calls tools, so the deadline
      // measures silence rather than total duration: any event proves the stream is alive.
      const restartIdleTimeout = () => {
        if (didFinish) {
          return
        }

        if (timeout) {
          clearTimeout(timeout)
        }

        timeout = setTimeout(failIdleTurn, ART_ASSISTANT_TURN_IDLE_TIMEOUT_MS)
        responseTimeout.current = timeout
      }

      subscription = requestSubscription<useArtAssistantConversationAgentTurnSubscription>(
        environment,
        {
          subscription: agentTurnSubscription,
          variables,
          onNext: (data) => {
            const event = data?.aiAgentTurn

            restartIdleTimeout()

            if (event) {
              const nextTurn = reduceActiveTurn(activeTurn, event)
              updateAssistant(nextTurn)

              if (event.__typename === "AIAgentTurnComplete") {
                if (nextTurn.message.phase === "error") {
                  reportFailure({ outcome: "stopped_without_answer", stopReason: event.stopReason })
                } else {
                  // The reduced message already holds every entity type the answer showed, so
                  // the tracked items cannot drift from what is on screen.
                  trackResponseReceived({
                    conversationID: input.conversationID,
                    durationMs: Date.now() - startedAt,
                    ...getArtAssistantItems(nextTurn.message.sections),
                    messageID: assistantMessage.id,
                    promptMessageID: userMessage.id,
                    response: nextTurn.message.text,
                    stopReason: event.stopReason,
                    toolCallCount: event.toolCallCount,
                  })
                }

                // Metaphysics keeps the stream open after the answer is final, so end the turn on
                // the application-level terminal event instead of waiting for the protocol one.
                finishTurn()
              }
            }
          },
          onError: (error) => {
            if (activeTurn.didReceiveTerminalEvent) {
              // The answer is already on screen, so keep it and only report the broken stream.
              reportFailure({ outcome: "trailing_stream_error", error })
              finish()
              return
            }

            reportFailure({ outcome: "stream_error", error })
            updateAssistant(failActiveTurn(activeTurn, artAssistantErrorKindForStreamError(error)))
            finish()
          },
          onCompleted: () => {
            if (!activeTurn.didReceiveTerminalEvent && activeTurn.message.phase === "responding") {
              reportFailure({ outcome: "ended_without_answer" })
              updateAssistant(failActiveTurn(activeTurn, "generic"))
            }

            finish()
          },
        }
      )

      if (didFinish) {
        subscription.dispose()
        return
      }

      activeSubscription.current = subscription
      restartIdleTimeout()
    },
    [
      abort,
      authenticationToken,
      environment,
      trackMessageSent,
      trackResponseReceived,
      trackTurnFailed,
      userID,
    ]
  )

  /**
   * Asks the latest prompt again in place of the answer that failed it, so the failed exchange
   * doesn't linger in the transcript or get replayed as history.
   */
  const retry = useCallback(() => {
    const current = messagesRef.current
    const failed = current.at(-1)
    const prompt = current.at(-2)

    if (failed?.role !== "assistant" || failed.phase !== "error" || prompt?.role !== "user") {
      return
    }

    messagesRef.current = current.slice(0, -2)
    submit(prompt.text, { image: prompt.image })
  }, [submit])

  const trackSuggestedReplyTappedInConversation = useCallback(
    (reply: string, position: number, responseMessageID: string) =>
      trackSuggestedReplyTapped({
        conversationID: conversationID.current,
        position,
        reply,
        responseMessageID,
      }),
    [trackSuggestedReplyTapped]
  )

  const trackAddImageTappedInConversation = useCallback(
    () => trackAddImageTapped(conversationID.current),
    [trackAddImageTapped]
  )

  const trackVoiceInputTappedInConversation = useCallback(
    (type: TappedArtAssistantVoiceInput["type"]) =>
      trackVoiceInputTapped(conversationID.current, type),
    [trackVoiceInputTapped]
  )

  const setFeedbackRating = useCallback(
    (messageID: string, rating: ArtAssistantFeedbackRating | undefined) => {
      setMessages((current) =>
        current.map((message) =>
          message.id === messageID && message.role === "assistant"
            ? { ...message, feedbackRating: rating }
            : message
        )
      )
    },
    []
  )

  // Optimistic: shows the latest tap at once, but sends one vote per message at a time, so
  // Phoenix saves the votes in the order they were tapped. Falls back to the vote that saved.
  const rateMessage = useCallback(
    (messageID: string, rating: ArtAssistantFeedbackRating) => {
      const message = messagesRef.current.find(({ id }) => id === messageID)

      if (
        message?.role !== "assistant" ||
        !message.feedbackID ||
        message.feedbackRating === rating
      ) {
        return
      }

      const { feedbackID } = message
      const state = (feedback.current[messageID] ??= { saving: false })

      const send = (vote: FeedbackVote) => {
        state.saving = true

        const settle = () => {
          const next = state.next
          state.saving = false
          state.next = undefined

          if (next && next.rating !== state.saved) {
            send(next)
          } else {
            setFeedbackRating(messageID, state.saved)
          }
        }

        commitFeedback({
          variables: { input: { feedbackID, rating: vote.rating } },
          onCompleted: (response, errors) => {
            if (!errors?.length && response.createAIAgentFeedback?.success) {
              state.saved = vote.rating
              trackFeedbackTapped({
                conversationID: vote.conversationID,
                feedbackID,
                rating: vote.rating,
                responseMessageID: messageID,
              })
            }
            settle()
          },
          onError: settle,
        })
      }

      // Read the conversation now: "New chat" may replace it before the vote saves.
      const vote = { rating, conversationID: conversationID.current }

      setFeedbackRating(messageID, rating)
      if (state.saving) {
        state.next = vote
      } else {
        send(vote)
      }
    },
    [commitFeedback, setFeedbackRating, trackFeedbackTapped]
  )

  return {
    isResponding,
    messages,
    rateMessage,
    retry,
    startNewConversation,
    submit,
    trackAddImageTapped: trackAddImageTappedInConversation,
    trackSuggestedReplyTapped: trackSuggestedReplyTappedInConversation,
    trackVoiceInputTapped: trackVoiceInputTappedInConversation,
  }
}

export const reduceActiveTurn = (turn: ActiveTurn, event: NormalizedAgentEvent): ActiveTurn => {
  switch (event.__typename) {
    case "AIAgentTextDelta":
      return turn
    case "AIAgentToolCall":
      return {
        ...turn,
        message: setActivity(turn.message, activityCopy(event.activity)),
      }
    case "AIAgentToolResult":
      // Keep the last activity visible. Tool call and result events can arrive in the same
      // network chunk, so replacing it with Thinking here could prevent it from rendering at all.
      return turn
    case "AIAgentTurnComplete": {
      const text = event.message

      if (!text?.trim()) {
        return failActiveTurn(
          { ...turn, didReceiveTerminalEvent: true },
          artAssistantErrorKindForStopReason(event.stopReason)
        )
      }

      const sections = toSections(event)

      return {
        ...turn,
        didReceiveTerminalEvent: true,
        message: {
          ...turn.message,
          text,
          phase: "complete",
          activity: undefined,
          sections: sections.length > 0 ? sections : undefined,
          suggestedReplies: (event.suggestedReplies ?? []).map((reply) => reply.text),
          feedbackID: event.feedbackID ?? undefined,
        },
      }
    }
    default:
      return turn
  }
}

export const toHistory = (messages: ArtAssistantMessage[]): AIAgentMessageInput[] =>
  messages.flatMap<AIAgentMessageInput>((message) => {
    if (message.role === "user") {
      return [
        {
          role: "USER" as const,
          content: message.text,
          ...(message.image ? { image: toImageInput(message.image) } : {}),
        },
      ]
    }

    if (message.phase !== "complete" || !message.text) {
      return []
    }

    const displayedSections = (message.sections ?? []).map(toDisplayedSection)

    return [
      {
        role: "ASSISTANT" as const,
        content: message.text,
        displayedSections: displayedSections.length > 0 ? displayedSections : undefined,
      },
    ]
  })

/**
 * Metaphysics' typed `sections` are the canonical result set; `artworks` is the field that
 * predates them and is kept in lockstep with the artworks section, so it is only read when no
 * section arrived at all. A section type this client doesn't know yet is skipped rather than
 * guessed at, which is what makes adding shows or fairs server-side a non-breaking change.
 */
const toSections = (event: TerminalAgentEvent): ArtAssistantSection[] => {
  const sections = (event.sections ?? [])
    .flatMap((section): ArtAssistantSection[] => {
      switch (section.__typename) {
        case "AIAgentArtworksSection":
          return [{ type: "artworks", artworkIDs: toInternalIDs(section.artworks) }]
        case "AIAgentArtistsSection":
          return [{ type: "artists", artistIDs: toInternalIDs(section.artists) }]
        default:
          return []
      }
    })
    // An empty section would render as a rail with no cards. Metaphysics already drops those,
    // so this only guards the legacy shapes and a future server regression.
    .filter((section) => sectionSize(section) > 0)

  if (sections.length > 0) {
    return sections
  }

  const artworkIDs = toInternalIDs(event.artworks ?? [])

  return artworkIDs.length > 0 ? [{ type: "artworks", artworkIDs }] : []
}

const toInternalIDs = (entities: readonly { readonly internalID: string }[]) =>
  entities.map((entity) => entity.internalID)

const sectionSize = (section: ArtAssistantSection) =>
  section.type === "artworks" ? section.artworkIDs.length : section.artistIDs.length

// GraphQL has no input unions, so replayed sections are described by an entity-type tag plus IDs.
const toDisplayedSection = (section: ArtAssistantSection): AIAgentDisplayedSectionInput =>
  section.type === "artworks"
    ? { entityType: "ARTWORK", internalIDs: section.artworkIDs }
    : { entityType: "ARTIST", internalIDs: section.artistIDs }

// The local `uri` is only for display, so it is left out of what Metaphysics receives.
const toImageInput = ({ s3Bucket, s3Key }: ArtAssistantImage): AIAgentImageInput => ({
  s3Bucket,
  s3Key,
})

const activityCopy = (activity: AIAgentActivity) =>
  activity === "%future added value" ? ACTIVITY_COPY.THINKING : ACTIVITY_COPY[activity]

const setActivity = (message: AssistantMessage, activity: string): AssistantMessage =>
  message.activity === activity ? message : { ...message, activity }

const failActiveTurn = (turn: ActiveTurn, error: ArtAssistantErrorKind): ActiveTurn => ({
  ...turn,
  message: {
    ...turn.message,
    text: ART_ASSISTANT_ERRORS[error].message,
    phase: "error",
    error,
    activity: undefined,
    sections: undefined,
  },
})
