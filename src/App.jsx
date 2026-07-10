import React, { useState, useEffect } from 'react'
import { Routes, Route, Navigate, Link } from 'react-router-dom'
import { supabase } from './lib/supabase'
import Auth from './components/Auth'
import Dashboard from './components/Dashboard'
import Settings from './components/Settings'
import HelpWalkthrough from './components/HelpWalkthrough'
import { Settings as SettingsIcon, Home, HelpCircle, LogOut } from 'lucide-react'

function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-instagram-dark">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-gray-700 border-t-instagram-pink"></div>
      </div>
    )
  }

  if (!session) {
    return <Auth />
  }

  return (
    <div className="min-h-screen bg-instagram-dark font-sans text-white pb-20 sm:pb-0 sm:pl-64">
      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 z-50 flex w-full border-t border-gray-800 bg-black/90 px-4 py-3 backdrop-blur-md sm:hidden justify-around">
        <Link to="/" className="flex flex-col items-center text-gray-400 hover:text-white">
          <Home size={24} />
          <span className="text-xs mt-1">Home</span>
        </Link>
        <Link to="/settings" className="flex flex-col items-center text-gray-400 hover:text-white">
          <SettingsIcon size={24} />
          <span className="text-xs mt-1">Settings</span>
        </Link>
        <Link to="/help" className="flex flex-col items-center text-gray-400 hover:text-white">
          <HelpCircle size={24} />
          <span className="text-xs mt-1">Help</span>
        </Link>
      </nav>

      {/* Desktop Sidebar Nav */}
      <aside className="fixed left-0 top-0 hidden h-screen w-64 flex-col border-r border-gray-800 bg-black px-4 py-8 sm:flex">
        <div className="mb-10 px-2">
          <h1 className="text-2xl font-bold text-instagram-gradient py-1">Reels Scraper</h1>
        </div>
        <nav className="flex flex-1 flex-col gap-4">
          <Link to="/" className="flex items-center gap-4 rounded-lg px-4 py-3 text-gray-300 transition-colors hover:bg-gray-900 hover:text-white">
            <Home size={24} />
            <span className="font-medium">Dashboard</span>
          </Link>
          <Link to="/settings" className="flex items-center gap-4 rounded-lg px-4 py-3 text-gray-300 transition-colors hover:bg-gray-900 hover:text-white">
            <SettingsIcon size={24} />
            <span className="font-medium">Settings</span>
          </Link>
          <Link to="/help" className="flex items-center gap-4 rounded-lg px-4 py-3 text-gray-300 transition-colors hover:bg-gray-900 hover:text-white">
            <HelpCircle size={24} />
            <span className="font-medium">Help</span>
          </Link>
        </nav>
        <button 
          onClick={() => supabase.auth.signOut()}
          className="flex items-center gap-4 rounded-lg px-4 py-3 text-red-500 transition-colors hover:bg-red-500/10"
        >
          <LogOut size={24} />
          <span className="font-medium">Sign Out</span>
        </button>
      </aside>

      <main className="p-4 sm:p-8 pt-6">
        <Routes>
          <Route path="/" element={<Dashboard session={session} />} />
          <Route path="/settings" element={<Settings session={session} />} />
          <Route path="/help" element={<HelpWalkthrough />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
