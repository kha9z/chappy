
import { useState, useEffect } from 'react'
import { Outlet, useMatch, useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { generateChannelSummary } from '../services/aiService'
import { deleteMyAccount } from '../services/userService'
import Sidebar from '../components/Sidebar'
import ChatToolbar from '../components/ChatToolbar'
import CreateChannelDialog from '../components/CreateChannelDialog'
import SummaryDialog from '../components/SummaryDialog'
import AccountActionsDialog from '../components/AccountActionsDialog'
import UserList from '../components/UserList'
import './ChatLayout.css'

export default function ChatLayout() {
    const navigate = useNavigate()
    const location = useLocation()
    const token = useAuthStore(state => state.token)
    const clearAuth = useAuthStore(state => state.clearAuth)
    const channelMatch = useMatch('/channels/:channelId')
    const channelId = channelMatch?.params.channelId
    const [showCreateChannel, setShowCreateChannel] = useState(false)
    const [refreshKey, setRefreshKey] = useState(0)
    const [showSummary, setShowSummary] = useState(false)
    const [summary, setSummary] = useState<string | null>(null)
    const [summaryError, setSummaryError] = useState<string | null>(null)
    const [isSummarizing, setIsSummarizing] = useState(false)
    const [showAccountActions, setShowAccountActions] = useState(false)
    const [isDeletingAccount, setIsDeletingAccount] = useState(false)
    const [deleteAccountError, setDeleteAccountError] = useState<string | null>(null)
    const [mobileView, setMobileView] = useState<'chat' | 'channels' | 'users'>('channels')

    useEffect(() => {
        if (location.pathname !== '/channels') {
            setMobileView('chat')
        } else {
            setMobileView('channels')
        }
    }, [location.pathname])

    function handleDisconnect() {
        clearAuth()
        navigate('/')
    }

    async function handleDeleteAccount() {
        if (!token || isDeletingAccount) return

        setIsDeletingAccount(true)
        setDeleteAccountError(null)

        try {
            await deleteMyAccount(token)
            clearAuth()
            navigate('/')
        } catch (error) {
            setDeleteAccountError(
                error instanceof Error
                    ? error.message
                    : 'Could not delete account'
            )
        } finally {
            setIsDeletingAccount(false)
        }
    }

    function handleChannelCreated(channelId: string) {
        setShowCreateChannel(false)
        setRefreshKey(previous => previous + 1)
        navigate(`/channels/${channelId}`)
    }

    async function handleSummarize() {
        if (!channelId || !token || isSummarizing) {
            return
        }

        setShowSummary(true)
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

    return (
        <div className="chappy-app">
            <header className="chappy-titlebar">
                <span>Chappy</span>
            </header>

            <ChatToolbar
                canDisconnect={!!token}
                canCreateChannel={!!token}
                canSummarize={!!token && !!channelId && !isSummarizing}
                isSummarizing={isSummarizing}
                mobileView={mobileView}
                onDisconnect={() => setShowAccountActions(true)}
                onCreateChannel={() => setShowCreateChannel(true)}
                onSummarize={() => void handleSummarize()}
                onMobileViewChange={setMobileView}
            />

            <div className={`chappy-workspace mobile-view-${mobileView}`}>
                <Sidebar refreshKey={refreshKey} />

                <section className="chappy-main">
                    <Outlet />

                    {showCreateChannel && (
                        <CreateChannelDialog
                            onClose={() => setShowCreateChannel(false)}
                            onCreated={handleChannelCreated}
                        />
                    )}

                    {showSummary && (
                        <SummaryDialog
                            summary={summary}
                            isLoading={isSummarizing}
                            error={summaryError}
                            onClose={() => setShowSummary(false)}
                        />
                    )}
                </section>

                {showAccountActions && (
                    <AccountActionsDialog
                        error={deleteAccountError}
                        isDeleting={isDeletingAccount}
                        onClose={() => {
                            setShowAccountActions(false)
                            setDeleteAccountError(null)
                        }}
                        onDisconnect={handleDisconnect}
                        onDisconnectAndDelete={() => void handleDeleteAccount()}
                    />
                )}

                <UserList />
            </div>
        </div>
    )
}
