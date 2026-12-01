import { z } from 'zod'
import { API_URL } from '../config/api'
import { useAuthStore } from '../stores/authStore'

const conversationSchema = z.object({
    conversationId: z.string(),
    otherUserId: z.string(),
    otherUsername: z.string(),
    createdAt: z.string(),
    lastMessageAt: z.string().optional(),
    lastMessagePreview: z.string().optional()
})

const privateMessageSchema = z.object({
    id: z.string(),
    conversationId: z.string(),
    senderId: z.string(),
    recipientId: z.string(),
    username: z.string(),
    content: z.string(),
    createdAt: z.string()
})

const privateConversationResponseSchema = z.object({
    conversationId: z.string(),
    user: z.object({
        id: z.string(),
        username: z.string()
    }),
    messages: z.array(privateMessageSchema)
})

export type PrivateConversation = z.infer<typeof conversationSchema>
export type PrivateMessage = z.infer<typeof privateMessageSchema>

function getAuthHeaders() {
    const token = useAuthStore.getState().token

    if (!token) {
        throw new Error('You must be logged in')
    }

    return {
        Authorization: `Bearer ${token}`
    }
}

export async function getPrivateConversations() {
    const response = await fetch(`${API_URL}/api/private-messages`, {
        headers: getAuthHeaders()
    })

    if (!response.ok) {
        throw new Error('Could not load private conversations')
    }

    const data: unknown = await response.json()
    return z.array(conversationSchema).parse(data)
}

export async function getPrivateMessages(userId: string) {
    const response = await fetch(
        `${API_URL}/api/private-messages/${encodeURIComponent(userId)}`,
        {
            headers: getAuthHeaders()
        }
    )

    if (!response.ok) {
        throw new Error('Could not load private messages')
    }

    const data: unknown = await response.json()
    return privateConversationResponseSchema.parse(data)
}

export async function sendPrivateMessage(
    userId: string,
    content: string
) {
    const response = await fetch(
        `${API_URL}/api/private-messages/${encodeURIComponent(userId)}`,
        {
            method: 'POST',
            headers: {
                ...getAuthHeaders(),
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ content })
        }
    )

    if (!response.ok) {
        throw new Error('Could not send private message')
    }

    const data: unknown = await response.json()
    return privateMessageSchema.parse(data)
}
