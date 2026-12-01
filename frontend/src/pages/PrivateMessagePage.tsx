import { Link, useLoaderData, useParams } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { usePrivateMessages } from '../hooks/usePrivateMessages'
import type { PrivateMessage } from '../services/privateMessageService'
import MessageForm from '../components/MessageForm'
import MessageList from '../components/MessageList'

type PrivateMessageLoaderData = {
    id: string
    username: string
}

export default function PrivateMessagePage() {
    const user = useLoaderData() as PrivateMessageLoaderData
    const { userId } = useParams<{ userId: string }>()
    const token = useAuthStore(state => state.token)

    const {
        messages,
        isLoading,
        error,
        isSending,
        handleSendMessage
    } = usePrivateMessages(userId ?? '', token)

    return (
        <div className="chat-page">
            <header className="chat-header">
                <h1>{user.username}</h1>
                <p>Private conversation</p>
            </header>

            <div className="chat-content">
                <div className="chat-messages">
                    {isLoading ? (
                        <p>Loading messages...</p>
                    ) : error && messages.length === 0 ? (
                        <p role="alert">{error}</p>
                    ) : messages.length === 0 ? (
                        <p>No messages yet. Say hello!</p>
                    ) : (
                        <MessageList
                            messages={messages as PrivateMessage[]}
                        />
                    )}

                    {error && messages.length > 0 && (
                        <p role="alert">{error}</p>
                    )}
                </div>

                <div className="chat-input">
                    {token ? (
                        <MessageForm
                            onSend={handleSendMessage}
                            isSending={isSending}
                        />
                    ) : (
                        <p>
                            <Link to="/">Log in</Link> to send messages.
                        </p>
                    )}
                </div>
            </div>
        </div>
    )
}
