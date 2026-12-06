import { useState, useEffect } from 'react'
import { Outlet, useMatch, useNavigate, useLocation, useMatches } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { useAccountActions } from '../hooks/useAccountActions'
import { useChannelSummary } from '../hooks/useChannelSummary'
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

    const {
        showAccountActions,
        isDeletingAccount,
        deleteAccountError,
        handleDisconnect,
        handleToolbarDisconnect,
        handleCloseAccountActions,
        handleDeleteAccount
    } = useAccountActions()

    const channelMatch = useMatch('/channels/:channelId')
    const channelId = channelMatch?.params.channelId

    const { summary, summaryError, isSummarizing, handleSummarize } = useChannelSummary(channelId)

    const [showCreateChannel, setShowCreateChannel] = useState(false)
    const [refreshKey, setRefreshKey] = useState(0)
    const [showSummary, setShowSummary] = useState(false)
    const [mobileView, setMobileView] = useState<'chat' | 'channels' | 'users'>('channels')

    const matches = useMatches()
    const activeMatch = matches[matches.length - 1]

    const pageData = activeMatch?.data as {
        name?: string
        username?: string
    } | undefined

    const title = pageData?.name
        ? `Chappy - ${pageData.name}`
        : pageData?.username
            ? `Chappy - Conversation with ${pageData.username}`
            : 'Chappy'

    useEffect(() => {
        if (location.pathname !== '/channels') {
            setMobileView('chat')
        } else {
            setMobileView('channels')
        }
    }, [location.pathname])

    function handleChannelCreated(channelId: string) {
        setShowCreateChannel(false)
        setRefreshKey(previous => previous + 1)
        navigate(`/channels/${channelId}`)
    }

    async function handleSummaryClick() {
        setShowSummary(true)
        await handleSummarize()
    }

    return (
        <div className="chappy-app">
            <header className="chappy-titlebar">
                <span>{title}</span>
            </header>

            <ChatToolbar
                canDisconnect={!showAccountActions}
                canCreateChannel={!!token && !showAccountActions}
                canSummarize={!!token && !!channelId && !isSummarizing && !showAccountActions}
                isSummarizing={isSummarizing}
                mobileView={mobileView}
                onDisconnect={handleToolbarDisconnect}
                onCreateChannel={() => setShowCreateChannel(true)}
                onSummarize={() => void handleSummaryClick()}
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

                <UserList />
            </div>

            {showAccountActions && (
                <AccountActionsDialog
                    error={deleteAccountError}
                    isDeleting={isDeletingAccount}
                    onClose={handleCloseAccountActions}
                    onDisconnect={handleDisconnect}
                    onDisconnectAndDelete={() => void handleDeleteAccount()}
                />
            )}
        </div>
    )
}
