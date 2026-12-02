type MobileView = 'chat' | 'channels' | 'users'

type ChatToolbarProps = {
    canDisconnect: boolean
    canCreateChannel: boolean
    canSummarize: boolean
    isSummarizing: boolean
    mobileView: MobileView
    onDisconnect: () => void
    onCreateChannel: () => void
    onSummarize: () => void
    onMobileViewChange: (view: MobileView) => void
}

export default function ChatToolbar({
    canDisconnect,
    canCreateChannel,
    canSummarize,
    isSummarizing,
    mobileView,
    onDisconnect,
    onCreateChannel,
    onSummarize,
    onMobileViewChange
}: ChatToolbarProps) {
    return (
        <>
            <nav className="chappy-toolbar">
                <button
                    type="button"
                    onClick={onDisconnect}
                    disabled={!canDisconnect}
                >
                    Disconnect
                </button>

                <button
                    type="button"
                    onClick={onCreateChannel}
                    disabled={!canCreateChannel}
                >
                    Create Channel
                </button>

                <button
                    className="ai-button"
                    type="button"
                    onClick={onSummarize}
                    disabled={!canSummarize}
                >
                    {isSummarizing ? 'Summarizing...' : 'Summarize'}
                </button>
            </nav>

            <nav className="mobile-navigation">
                <button
                    type="button"
                    className={mobileView === 'chat' ? 'active' : ''}
                    onClick={() => onMobileViewChange('chat')}
                >
                    Chat
                </button>

                <button
                    type="button"
                    className={mobileView === 'channels' ? 'active' : ''}
                    onClick={() => onMobileViewChange('channels')}
                >
                    Channels
                </button>

                <button
                    type="button"
                    className={mobileView === 'users' ? 'active' : ''}
                    onClick={() => onMobileViewChange('users')}
                >
                    Users
                </button>
            </nav>
        </>
    )
}
