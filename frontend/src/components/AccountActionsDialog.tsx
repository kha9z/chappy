type AccountActionsDialogProps = {
    error: string | null
    isDeleting: boolean
    onClose: () => void
    onDisconnect: () => void
    onDisconnectAndDelete: () => void
}

export default function AccountActionsDialog({
    error,
    isDeleting,
    onClose,
    onDisconnect,
    onDisconnectAndDelete
}: AccountActionsDialogProps) {
    return (
        <div className="dialog-overlay">
            <div className="dialog-window">
                <h2>Account Options</h2>

                <p>What would you like to do?</p>

                <div className="dialog-actions">
                    <button
                        type="button"
                        onClick={onDisconnect}
                        disabled={isDeleting}
                    >
                        Disconnect
                    </button>

                    <button
                        type="button"
                        className="account-delete-button"
                        onClick={onDisconnectAndDelete}
                        disabled={isDeleting}
                    >
                        {isDeleting
                            ? 'Deleting Account...'
                            : 'Disconnect and Delete Account'}
                    </button>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isDeleting}
                    >
                        Cancel
                    </button>
                </div>

                <p>
                    Disconnecting keeps your account. Deleting permanently
                    removes your account and its associated data.
                </p>

                {error && (
                    <p role="alert">{error}</p>
                )}
            </div>
        </div>
    )
}
