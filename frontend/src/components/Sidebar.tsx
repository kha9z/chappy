import "./Sidebar.css"
import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import type { Channel } from '@chappy/shared'
import { getChannels, deleteChannel } from '../services/channelService'
import { getPrivateConversations, type PrivateConversation } from '../services/privateMessageService'
import { useAuthStore } from '../stores/authStore'

type SidebarProps = {
    refreshKey: number
}

export default function Sidebar({ refreshKey }: SidebarProps) {
    const [channels, setChannels] = useState<Channel[]>([])
    const [conversations, setConversations] = useState<PrivateConversation[]>([])
    const [error, setError] = useState('')
    const [isLoading, setIsLoading] = useState(true)
    const [deletingChannelId, setDeletingChannelId] = useState<string | null>(null)
    const [closedConversationIds, setClosedConversationIds] = useState<Set<string>>(() => new Set())
    const [unreadChannels, setUnreadChannels] = useState<Set<string>>(new Set())
    const [unreadConversations, setUnreadConversations] = useState<Set<string>>(new Set())
    const previousActivity = useRef<Map<string, string>>(new Map())
    const token = useAuthStore(state => state.token)
    const location = useLocation()
    const navigate = useNavigate()

    useEffect(() => {
        let isActive = true

        async function loadSidebar() {
            try {
                const [channelData, conversationData] = await Promise.all([
                    getChannels(),
                    token ? getPrivateConversations() : Promise.resolve([])
                ])

                if (!isActive) return

                setError('')

                setChannels(
                    [...channelData].sort((a, b) => {
                        if (a.name.toLowerCase() === 'general') return -1
                        if (b.name.toLowerCase() === 'general') return 1
                        return a.name.localeCompare(b.name)
                    })
                )

                setConversations(conversationData)

                const activeChannelId = location.pathname.match(
                    /^\/channels\/([^/]+)$/
                )?.[1]

                const activePrivateUserId = location.pathname.match(
                    /^\/channels\/private\/([^/]+)$/
                )?.[1]

                const newUnreadChannels = new Set<string>()
                const newUnreadConversations = new Set<string>()

                for (const channel of channelData) {
                    const channelId = channel.PK.replace(/^CHANNEL#/, '')
                    const activity = (channel as Channel & {
                        lastMessageAt?: string
                    }).lastMessageAt

                    if (!activity) continue

                    const key = `channel-${channelId}`
                    const previous = previousActivity.current.get(key)

                    if (
                        previous &&
                        previous !== activity &&
                        channelId !== activeChannelId
                    ) {
                        newUnreadChannels.add(channelId)
                    }

                    previousActivity.current.set(key, activity)
                }

                for (const conversation of conversationData) {
                    const activity = conversation.lastMessageAt

                    if (!activity) continue

                    const userId = conversation.otherUserId
                    const key = `private-${userId}`
                    const previous = previousActivity.current.get(key)

                    if (
                        previous &&
                        previous !== activity &&
                        userId !== activePrivateUserId
                    ) {
                        newUnreadConversations.add(userId)
                    }

                    previousActivity.current.set(key, activity)
                }

                setUnreadChannels(current => {
                    const updated = new Set([...current, ...newUnreadChannels])

                    if (activeChannelId) {
                        updated.delete(activeChannelId)
                    }

                    return updated
                })

                setUnreadConversations(current => {
                    const updated = new Set([...current, ...newUnreadConversations])

                    if (activePrivateUserId) {
                        updated.delete(activePrivateUserId)
                    }

                    return updated
                })

            } catch (error) {
                if (isActive) {
                    console.error('Could not load sidebar:', error)
                    setError('Could not load sidebar')
                }
            } finally {
                if (isActive) {
                    setIsLoading(false)
                }
            }
        }

        void loadSidebar()

        const interval = setInterval(() => {
            void loadSidebar()
        }, 3000)

        return () => {
            isActive = false
            clearInterval(interval)
        }
    }, [refreshKey, token, location.pathname])

    async function handleDeleteChannel(channel: Channel) {
        const channelId = channel.PK.replace(/^CHANNEL#/, '')

        const confirmed = window.confirm(
            `Are you sure you want to delete #${channel.name}? All messages and memberships in this channel will be deleted.`
        )

        if (!confirmed) return

        setDeletingChannelId(channelId)
        setError('')

        try {
            await deleteChannel(channelId)

            setChannels(current =>
                current.filter(item => item.PK !== channel.PK)
            )

            setUnreadChannels(current => {
                const updated = new Set(current)
                updated.delete(channelId)
                return updated
            })

            if (location.pathname === `/channels/${channelId}`) {
                navigate('/channels')
            }
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : 'Could not delete channel'
            )
        } finally {
            setDeletingChannelId(null)
        }
    }

    function handleCloseConversation(userId: string) {
        setClosedConversationIds(current => {
            const updated = new Set(current)
            updated.add(userId)
            return updated
        })

        setConversations(current =>
            current.filter(conversation => conversation.otherUserId !== userId)
        )

        setUnreadConversations(current => {
            const updated = new Set(current)
            updated.delete(userId)
            return updated
        })

        if (location.pathname === `/channels/private/${userId}`) {
            navigate('/channels')
        }
    }

    return (
        <aside className="chappy-sidebar">
            <div className="sidebar-network">
                Chappy network
            </div>

            <div className="sidebar-group">
                <div className="sidebar-group-title">
                    Channels
                </div>

                <nav aria-label="Channels">
                    {channels.map(channel => {
                        const channelId = channel.PK.replace(/^CHANNEL#/, '')
                        const isGeneral = channelId.toLowerCase() === 'general'

                        return (
                            <div key={channel.PK} className="sidebar-channel-row">
                                <NavLink
                                    to={`/channels/${channelId}`}
                                    className={({ isActive }) =>
                                        isActive
                                            ? 'sidebar-channel active'
                                            : 'sidebar-channel'
                                    }
                                >
                                    <span aria-hidden="true">
                                        {channel.isLocked ? '🔒' : '#'}
                                    </span>

                                    <span className={
                                        unreadChannels.has(channelId)
                                            ? 'sidebar-unread'
                                            : ''
                                    }>
                                        {channel.name}
                                    </span>
                                </NavLink>

                                {token && !isGeneral && (
                                    <button
                                        type="button"
                                        className="sidebar-delete-channel"
                                        onClick={() => handleDeleteChannel(channel)}
                                        disabled={deletingChannelId === channelId}
                                        title={`Delete ${channel.name}`}
                                    >
                                        {deletingChannelId === channelId ? '...' : '×'}
                                    </button>
                                )}
                            </div>
                        )
                    })}
                </nav>
            </div>

            <div className="sidebar-group">
                <div className="sidebar-group-title">
                    Private Messages
                </div>

                <nav aria-label="Private messages">
                    {conversations
                        .filter(conversation =>
                            !closedConversationIds.has(conversation.otherUserId)
                        )
                        .map(conversation => (
                            <div
                                key={conversation.otherUserId}
                                className="sidebar-channel-row"
                            >
                                <NavLink
                                    to={`/channels/private/${conversation.otherUserId}`}
                                    className={({ isActive }) =>
                                        isActive
                                            ? 'sidebar-channel active'
                                            : 'sidebar-channel'
                                    }
                                >
                                    <span aria-hidden="true">●</span>

                                    <span className={
                                        unreadConversations.has(conversation.otherUserId)
                                            ? 'sidebar-unread'
                                            : ''
                                    }>
                                        {conversation.otherUsername}
                                    </span>
                                </NavLink>

                                <button
                                    type="button"
                                    className="sidebar-delete-channel"
                                    onClick={() =>
                                        handleCloseConversation(conversation.otherUserId)
                                    }
                                    title={`Close conversation with ${conversation.otherUsername}`}
                                    aria-label={`Close conversation with ${conversation.otherUsername}`}
                                >
                                    ×
                                </button>
                            </div>
                        ))}
                </nav>

                {token && !isLoading && conversations.filter(
                    conversation => !closedConversationIds.has(conversation.otherUserId)
                ).length === 0 && (
                        <p className="sidebar-empty">
                            No private messages
                        </p>
                    )}
            </div>

            {isLoading && <p>Loading...</p>}
            {error && <p role="alert">{error}</p>}
        </aside>
    )
}
