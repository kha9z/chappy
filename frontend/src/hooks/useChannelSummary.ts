import { useState } from 'react'
import { useAuthStore } from '../stores/authStore'
import { generateChannelSummary } from '../services/aiService'

export function useChannelSummary(channelId?: string) {
    const token = useAuthStore(state => state.token)

    const [summary, setSummary] = useState<string | null>(null)
    const [summaryError, setSummaryError] = useState<string | null>(null)
    const [isSummarizing, setIsSummarizing] = useState(false)

    async function handleSummarize() {
        if (!channelId || !token || isSummarizing) {
            return
        }

        setSummary(null)
        setSummaryError(null)
        setIsSummarizing(true)

        try {
            const result = await generateChannelSummary(channelId)
            setSummary(result)
        } catch (error) {
            console.error('Could not generate summary:', error)

            setSummaryError(
                error instanceof Error
                    ? error.message
                    : 'Could not generate summary'
            )
        } finally {
            setIsSummarizing(false)
        }
    }

    return { summary, summaryError, isSummarizing, handleSummarize }
}
