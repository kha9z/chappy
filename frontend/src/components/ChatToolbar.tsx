import aiIcon from '../assets/ai.png'
import createChannelIcon from '../assets/createchannel.png'
import disconnectIcon from '../assets/disconnect.png'
import chappyText from '../assets/chappytext.png'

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
                    className="toolbar-icon-button"
                    type="button"
                    onClick={onDisconnect}
                    disabled={!canDisconnect}
                    title="Disconnect"
                    aria-label="Disconnect"
                >
                    <img src={disconnectIcon} alt="" />
                </button>

                <button
                    className="toolbar-icon-button"
                    type="button"
                    onClick={onCreateChannel}
                    disabled={!canCreateChannel}
                    title="Create Channel"
                    aria-label="Create Channel"
                >
                    <img src={createChannelIcon} alt="" />
                </button>

                <button
                    className="toolbar-icon-button ai-button"
                    type="button"
                    onClick={onSummarize}
                    disabled={!canSummarize}
                    title={isSummarizing ? 'Summarizing...' : 'AI Summary'}
                    aria-label="AI Summary"
                >
                    <img src={aiIcon} alt="" />
                </button>

                <img className="toolbar-logo" src={chappyText} alt="Chappy" />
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
