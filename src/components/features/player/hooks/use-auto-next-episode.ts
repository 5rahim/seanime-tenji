import { AUTO_NEXT_COUNTDOWN_SECONDS, evaluateAutoNextAction, type AutoNextMode } from "@/lib/player/auto-next"
import type { PlayerStatus } from "@/lib/player/types"
import React from "react"

interface UseAutoNextEpisodeParams {
    sourceId: string | undefined
    status: PlayerStatus
    canAutoAdvance: boolean
    isPiPActive: boolean
    autoNextMode: AutoNextMode
    paused: boolean
    currentTime: number
    duration: number
    remainingTime: number
    eofReached: boolean
    playNextEpisode: () => void
}

/**
 * Manages auto-next episode countdown and instant advancement logic.
 */
export function useAutoNextEpisode(params: UseAutoNextEpisodeParams) {
    const {
        sourceId, status, canAutoAdvance, isPiPActive, autoNextMode,
        paused, currentTime, duration, remainingTime, eofReached, playNextEpisode,
    } = params

    const [autoNextCountdown, setAutoNextCountdown] = React.useState<number | null>(null)
    const autoNextTriggeredRef = React.useRef<string | null>(null)
    const autoNextDismissedRef = React.useRef<string | null>(null)

    const cancelAutoNext = () => {
        if (sourceId) autoNextDismissedRef.current = sourceId
        setAutoNextCountdown(null)
    }

    // reset on source change
    React.useEffect(() => {
        setAutoNextCountdown(null)
        autoNextTriggeredRef.current = null
        autoNextDismissedRef.current = null
    }, [sourceId])

    // evaluate auto-next trigger
    React.useEffect(() => {
        const action = evaluateAutoNextAction({
            sourceId,
            status,
            canAutoAdvance,
            isPiPActive,
            autoNextMode,
            paused,
            currentTime,
            duration,
            remainingTime,
            eofReached,
            alreadyTriggered: Boolean(sourceId && autoNextTriggeredRef.current === sourceId),
            dismissed: Boolean(sourceId && autoNextDismissedRef.current === sourceId),
        })

        if (action === "none") {
            setAutoNextCountdown(null)
            return
        }

        if (action === "instant") {
            if (sourceId) autoNextTriggeredRef.current = sourceId
            setAutoNextCountdown(null)
            playNextEpisode()
            return
        }

        setAutoNextCountdown(current => current ?? AUTO_NEXT_COUNTDOWN_SECONDS)
    }, [status, canAutoAdvance, isPiPActive, autoNextMode, remainingTime, sourceId, duration, eofReached, paused, currentTime, playNextEpisode])

    // tick down
    React.useEffect(() => {
        if (!sourceId || autoNextCountdown === null) return
        if (autoNextTriggeredRef.current === sourceId) return

        if (autoNextCountdown <= 0) {
            autoNextTriggeredRef.current = sourceId
            setAutoNextCountdown(null)
            playNextEpisode()
            return
        }

        const timeout = setTimeout(() => {
            setAutoNextCountdown(current => current === null ? null : current - 1)
        }, 1000)

        return () => clearTimeout(timeout)
    }, [autoNextCountdown, playNextEpisode, sourceId])

    const triggerAutoNext = () => {
        if (sourceId) autoNextTriggeredRef.current = sourceId
        setAutoNextCountdown(null)
        playNextEpisode()
    }

    return {
        autoNextCountdown,
        cancelAutoNext,
        triggerAutoNext,
        autoNextTriggeredRef,
    }
}
