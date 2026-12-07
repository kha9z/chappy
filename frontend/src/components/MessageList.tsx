import { useEffect, useRef } from 'react'
import './MessageList.css'

export type MessageListItem = {
    id: string
    username: string
    content: string
    createdAt: string
}

type MessageListProps = {
    messages: MessageListItem[]
}

export default function MessageList({ messages }: MessageListProps) {
    const listRef = useRef<HTMLDivElement>(null)
    const shouldAutoScroll = useRef(true)
    const previousLastId = useRef<string | null>(null)
    const lastMessageId = messages.at(-1)?.id ?? null

    function handleScroll() {
        const list = listRef.current

        if (!list) return

        const distanceFromBottom =
            list.scrollHeight - list.scrollTop - list.clientHeight

        shouldAutoScroll.current = distanceFromBottom < 100
    }

    useEffect(() => {
        const list = listRef.current

        if (!list || !lastMessageId) {
            previousLastId.current = lastMessageId
            return
        }

        if (previousLastId.current !== lastMessageId) {
            if (shouldAutoScroll.current) {
                list.scrollTo({
                    top: list.scrollHeight,
                    behavior: previousLastId.current ? 'smooth' : 'instant'
                })
            }

            previousLastId.current = lastMessageId
        }
    }, [lastMessageId])

    return (
        <div
            className="message-list"
            ref={listRef}
            onScroll={handleScroll}
        >
            <ul>
                {messages.map(message => (
                    <li key={message.id}>
                        <time dateTime={message.createdAt}>
                            {new Date(message.createdAt).toLocaleTimeString(
                                undefined,
                                {
                                    hour: '2-digit',
                                    minute: '2-digit'
                                }
                            )}
                        </time>

                        <strong>{message.username}:</strong>

                        <span className="message-content">
                            {message.content}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    )
}
