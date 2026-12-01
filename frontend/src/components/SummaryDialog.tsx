import './SummaryDialog.css'

type SummaryDialogProps = {
    summary: string | null
    isLoading: boolean
    error: string | null
    onClose: () => void
}

export default function SummaryDialog({
    summary,
    isLoading,
    error,
    onClose
}: SummaryDialogProps) {
    return (
        <div className="summary-overlay">
            <section
                className="summary-window"
                role="dialog"
                aria-modal="true"
                aria-labelledby="summary-title"
            >
                <header className="summary-titlebar">
                    <span id="summary-title">Channel Summary</span>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close summary"
                    >
                        x
                    </button>
                </header>

                <div className="summary-body">
                    {isLoading ? (
                        <p>Gemini is summarizing the conversation...</p>
                    ) : error ? (
                        <p role="alert">{error}</p>
                    ) : (
                        <p className="summary-text">{summary}</p>
                    )}
                </div>

                <footer className="summary-footer">
                    <button type="button" onClick={onClose}>
                        OK
                    </button>
                </footer>
            </section>
        </div>
    )
}
