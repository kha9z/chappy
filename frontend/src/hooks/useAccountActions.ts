import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { deleteMyAccount } from '../services/userService'

export function useAccountActions() {
    const navigate = useNavigate()
    const token = useAuthStore(state => state.token)
    const clearAuth = useAuthStore(state => state.clearAuth)

    const [showAccountActions, setShowAccountActions] = useState(false)
    const [isDeletingAccount, setIsDeletingAccount] = useState(false)
    const [deleteAccountError, setDeleteAccountError] = useState<string | null>(null)

    function handleDisconnect() {
        clearAuth()
        navigate('/')
    }

    function handleToolbarDisconnect() {
        if (token) {
            setShowAccountActions(true)
        } else {
            handleDisconnect()
        }
    }

    function handleCloseAccountActions() {
        setShowAccountActions(false)
        setDeleteAccountError(null)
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

    return {
        showAccountActions,
        isDeletingAccount,
        deleteAccountError,
        handleDisconnect,
        handleToolbarDisconnect,
        handleCloseAccountActions,
        handleDeleteAccount
    }
}
