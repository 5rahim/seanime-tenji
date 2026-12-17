import type { PlayerStatus } from "./types"

export type AutoNextMode = "off" | "countdown" | "instant"

export const AUTO_NEXT_TRIGGER_REMAINING_SECONDS = 4
export const AUTO_NEXT_INSTANT_TRIGGER_REMAINING_SECONDS = 0.5
export const AUTO_NEXT_TRIGGER_PROGRESS_THRESHOLD = 0.97
export const AUTO_NEXT_COUNTDOWN_SECONDS = 5

export const AUTO_NEXT_MODE_OPTIONS: ReadonlyArray<{
    value: AutoNextMode
    label: string
    shortLabel: string
    description: string
}> = [
    {
        value: "countdown",
        label: "Countdown (5s)",
        shortLabel: "5s countdown",
        description: "Show an Up next prompt for 5 seconds before playing the next episode.",
    },
    {
        value: "instant",
        label: "Instant",
        shortLabel: "Instant",
        description: "Play the next episode immediately when the current episode ends.",
    },
    {
        value: "off",
        label: "Off",
        shortLabel: "Off",
        description: "Stay on the current episode when playback ends.",
    },
]

export function formatAutoNextModeLabel(mode: AutoNextMode): string {
    return AUTO_NEXT_MODE_OPTIONS.find(option => option.value === mode)?.shortLabel ?? "5s countdown"
}

export function resolveMigratedAutoNextMode(raw: {
    autoNextMode?: unknown
    autoNextEpisode?: unknown
}): AutoNextMode {
    if (raw.autoNextMode === "off" || raw.autoNextMode === "countdown" || raw.autoNextMode === "instant") {
        return raw.autoNextMode
    }
    if (raw.autoNextEpisode === false) {
        return "off"
    }
    return "countdown"
}

export type AutoNextAction = "none" | "countdown" | "instant"

export function evaluateAutoNextAction(params: {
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
    alreadyTriggered: boolean
    dismissed: boolean
}): AutoNextAction {
    const {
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
        alreadyTriggered,
        dismissed,
    } = params

    // Ignore stale state while a new source is still initializing or after an error.
    if (status !== "ready" && status !== "buffering") {
        return "none"
    }

    // mpv runs with keep-open on Android, so it reports paused once the file ends; don't treat that as a user pause.
    if (!sourceId || autoNextMode === "off" || !canAutoAdvance || (paused && !eofReached) || isPiPActive) {
        return "none"
    }
    if (alreadyTriggered || dismissed) {
        return "none"
    }

    const progressRatio = duration > 0 ? currentTime / duration : 0
    if (progressRatio < AUTO_NEXT_TRIGGER_PROGRESS_THRESHOLD) {
        return "none"
    }

    if (autoNextMode === "instant") {
        const isAtEnd = eofReached || (
            duration > 0
            && currentTime > 0
            && remainingTime <= AUTO_NEXT_INSTANT_TRIGGER_REMAINING_SECONDS
        )
        return isAtEnd ? "instant" : "none"
    }

    const isNearEnd = duration > 0
        && currentTime > 0
        && remainingTime <= AUTO_NEXT_TRIGGER_REMAINING_SECONDS
    return (isNearEnd || eofReached) ? "countdown" : "none"
}
