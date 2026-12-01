import { useEffect, useState } from 'react'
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
    const token = useAuthStore(state => state.token)
    const location = useLocation()
    const navigate = useNavigate()

    useEffect(() => {
        let isActive = true

        async function loadSidebar() {
            setIsLoading(true)
            setError('')

            try {
                const channelData = await getChannels()

                if (!isActive) return

                setChannels(
                    [...channelData].sort((a, b) => {
                        if (a.name.toLowerCase() === 'general') return -1
                        if (b.name.toLowerCase() === 'general') return 1
                        return a.name.localeCompare(b.name)
                    })
                )

                if (token) {
                    const conversationData = await getPrivateConversations()

                    if (isActive) {
                        setConversations(conversationData)
                    }
                } else {
                    setConversations([])
                }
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

        return () => {
            isActive = false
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

                                    <span>{channel.name}</span>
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
                    {conversations.map(conversation => (
                        <NavLink
                            key={conversation.otherUserId}
                            to={`/channels/private/${conversation.otherUserId}`}
                            className={({ isActive }) =>
                                isActive
                                    ? 'sidebar-channel active'
                                    : 'sidebar-channel'
                            }
                        >
                            <span aria-hidden="true">●</span>
                            <span>{conversation.otherUsername}</span>
                        </NavLink>
                    ))}
                </nav>

                {token && !isLoading && conversations.length === 0 && (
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
