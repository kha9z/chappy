import { z } from 'zod'
import { API_URL } from '../config/api'
import { useAuthStore } from '../stores/authStore'

const summarySchema = z.object({
    summary: z.string().min(1)
})

export async function generateChannelSummary(channelId: string) {
    const token = useAuthStore.getState().token

    if (!token) {
        throw new Error('You must be logged in to generate a summary')
    }

    const response = await fetch(
        `${API_URL}/api/ai/channels/${encodeURIComponent(channelId)}/summary`,
        {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    )

    const data: unknown = await response.json()

    if (!response.ok) {
        const errorMessage =
            typeof data === 'object' &&
            data !== null &&
            'error' in data &&
            typeof data.error === 'string'
                ? data.error
                : 'Could not generate summary'

        throw new Error(errorMessage)
    }

    return summarySchema.parse(data).summary
}
