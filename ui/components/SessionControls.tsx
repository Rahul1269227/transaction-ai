'use client'

import { useEffect } from 'react'
import { LogOut } from 'lucide-react'

const goToLogin = () => window.location.assign('/login')

export default function SessionControls() {
  // Go back to the sign-in page when the session ends
  useEffect(() => {
    const check = async () => {
      const response = await fetch('/api/auth/session').catch(() => null)
      if (response?.status === 401) goToLogin()
    }
    const interval = setInterval(check, 60000)
    window.addEventListener('focus', check)
    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', check)
    }
  }, [])

  const signOut = async () => {
    const response = await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null)
    if (response?.ok || response?.status === 401) goToLogin()
  }

  return (
    <button
      onClick={signOut}
      className="glass dark:glass-dark px-4 py-2 rounded-xl premium-border inline-flex items-center text-sm font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
    >
      <LogOut className="w-4 h-4 mr-2" aria-hidden="true" />
      Sign out
    </button>
  )
}
