import { useState } from 'react'
import { Outlet, useMatch, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { generateChannelSummary } from '../services/aiService'
import { deleteMyAccount } from '../services/userService'
import Sidebar from '../components/Sidebar'
import CreateChannelDialog from '../components/CreateChannelDialog'
import SummaryDialog from '../components/SummaryDialog'
import UserList from '../components/UserList'
import './ChatLayout.css'

export default function ChatLayout() {
    const navigate = useNavigate()
    const token = useAuthStore(state => state.token)
    const channelMatch = useMatch('/channels/:channelId')
    const channelId = channelMatch?.params.channelId
    const [showCreateChannel, setShowCreateChannel] = useState(false)
    const [refreshKey, setRefreshKey] = useState(0)
    const [showSummary, setShowSummary] = useState(false)
    const [summary, setSummary] = useState<string | null>(null)
    const [summaryError, setSummaryError] = useState<string | null>(null)
    const [isSummarizing, setIsSummarizing] = useState(false)
    const [showDeleteAccount, setShowDeleteAccount] = useState(false)
    const [isDeletingAccount, setIsDeletingAccount] = useState(false)
    const [deleteAccountError, setDeleteAccountError] = useState<string | null>(null)
    const clearAuth = useAuthStore(state => state.clearAuth)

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


    return (
        <div className="chappy-app">
            <header className="chappy-titlebar">
                <span>Chappy</span>
            </header>

            <nav className="chappy-toolbar">
                <button type="button">Connect</button>
                <button type="button">Disconnect</button>

                <button
                    type="button"
                    onClick={() => navigate('/channels')}
                >
                    Channel List
                </button>

                <button
                    type="button"
                    onClick={() => setShowCreateChannel(true)}
                    disabled={!token}
                >
                    Create Channel
                </button>

                <button type="button">Messages</button>

                <button
                    type="button"
                    onClick={() => setShowDeleteAccount(true)}
                    disabled={!token}
                >
                    Delete Account
                </button>

                <button
                    type="button"
                    onClick={() => void handleSummarize()}
                    disabled={!token || !channelId || isSummarizing}
                >
                    {isSummarizing ? 'Summarizing...' : 'Summarize'}
                </button>
            </nav>

            <div className="chappy-workspace">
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

                {showDeleteAccount && (
                    <div className="dialog-overlay">
                        <div className="dialog-window">
                            <h2>Delete Account</h2>

                            <p> Are you sure you want to permanently delete your account? </p>

                            <p> Your private messages, memberships and channels you created will also be deleted. </p>

                            {deleteAccountError && (
                                <p role="alert">{deleteAccountError}</p>
                            )}

                            <div className="dialog-actions">
                                <button
                                    type="button"
                                    onClick={() => setShowDeleteAccount(false)}
                                    disabled={isDeletingAccount}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    onClick={() => void handleDeleteAccount()}
                                    disabled={isDeletingAccount}
                                >
                                    {isDeletingAccount ? 'Deleting...' : 'Delete Account'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                <UserList />
            </div>
        </div>
    )
}
