import { useEffect, useRef, useState } from 'react'
import { getPrivateMessages, sendPrivateMessage } from '../services/privateMessageService'
import type { PrivateMessage } from '../services/privateMessageService'

type PrivateMessageState = {
    userId: string
    token: string | null
    messages: PrivateMessage[]
    isLoading: boolean
    error: string | null
}

export function usePrivateMessages(
    userId: string,
    token: string | null
) {
    const [state, setState] = useState<PrivateMessageState>({
        userId,
        token,
        messages: [],
        isLoading: true,
        error: null
    })

    const [isSending, setIsSending] = useState(false)
    const sendingRef = useRef(false)
    const requestVersion = useRef(0)

    const isCurrentConversation =
        state.userId === userId &&
        state.token === token

    useEffect(() => {
        const version = ++requestVersion.current
        let cancelled = false

        setState({
            userId,
            token,
            messages: [],
            isLoading: true,
            error: null
        })

        if (!token || !userId) {
            return
        }

        async function loadMessages() {
            try {
                const conversation = await getPrivateMessages(userId)

                if (!cancelled && version === requestVersion.current) {
                    setState({
                        userId,
                        token,
                        messages: conversation.messages,
                        isLoading: false,
                        error: null
                    })
                }
            } catch (error) {
                if (!cancelled && version === requestVersion.current) {
                    console.error('Could not load private messages:', error)

                    setState({
                        userId,
                        token,
                        messages: [],
                        isLoading: false,
                        error: 'Could not load private messages'
                    })
                }
            }
        }

        void loadMessages()

        return () => {
            cancelled = true
        }
    }, [userId, token])

    useEffect(() => {
        if (!token || !userId) {
            return
        }

        let cancelled = false
        let isRefreshing = false

        async function refreshMessages() {
            if (isRefreshing || sendingRef.current) {
                return
            }

            isRefreshing = true

            try {
                const conversation = await getPrivateMessages(userId)

                if (!cancelled) {
                    setState(previous => {
                        if (
                            previous.userId !== userId ||
                            previous.token !== token ||
                            sendingRef.current
                        ) {
                            return previous
                        }

                        return {
                            ...previous,
                            messages: conversation.messages
                        }
                    })
                }
            } catch (error) {
                console.error('Could not refresh private messages:', error)
            } finally {
                isRefreshing = false
            }
        }

        const interval = setInterval(() => {
            void refreshMessages()
        }, 3000)

        return () => {
            cancelled = true
            clearInterval(interval)
        }
    }, [userId, token])

    async function handleSendMessage(content: string) {
        if (
            !token ||
            !userId ||
            !isCurrentConversation ||
            state.isLoading ||
            sendingRef.current ||
            !content.trim()
        ) {
            return false
        }

        sendingRef.current = true
        setIsSending(true)

        const version = requestVersion.current

        try {
            const newMessage = await sendPrivateMessage(userId, content)

            if (version === requestVersion.current) {
                setState(previous => ({
                    ...previous,
                    messages: [...previous.messages, newMessage],
                    error: null
                }))
            }

            return true
        } catch (error) {
            console.error('Could not send private message:', error)

            if (version === requestVersion.current) {
                setState(previous => ({
                    ...previous,
                    error: 'Could not send private message'
                }))
            }

            return false
        } finally {
            sendingRef.current = false
            setIsSending(false)
        }
    }

    return {
        messages: isCurrentConversation ? state.messages : [],
        isLoading: !isCurrentConversation || state.isLoading,
        error: isCurrentConversation ? state.error : null,
        isSending,
        handleSendMessage
    }
}
