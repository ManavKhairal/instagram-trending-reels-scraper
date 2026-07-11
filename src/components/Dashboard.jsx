import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { Play, Trash2, MapPin, Hash, ExternalLink, AlertTriangle } from 'lucide-react'
import Confetti from 'react-confetti'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'

export default function Dashboard({ session }) {
  const [loading, setLoading] = useState(false)
  const [reels, setReels] = useState([])
  const [showConfetti, setShowConfetti] = useState(false)
  const [error, setError] = useState(null)
  const [hasSettings, setHasSettings] = useState(true)

  useEffect(() => {
    checkSettings()
    fetchReels()
  }, [])

  const fetchReels = async () => {
    const { data, error } = await supabase
      .from('reels')
      .select('*')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(50)
      
    if (data) {
      setReels(data)
    }
  }

  const checkSettings = async () => {
    const { data } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', session.user.id)
      .maybeSingle()

    if (!data || !data.apify_token || !data.google_apps_script_url) {
      setHasSettings(false)
    }
  }

  const handleScrape = async () => {
    setLoading(true)
    setError(null)
    setShowConfetti(false)
    
    try {
      const response = await fetch('/.netlify/functions/apify-proxy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        }
      })
      
      const data = await response.json()
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to start scraping task')
      }

      if (!data.runId) {
        throw new Error('Could not get a Run ID from Apify')
      }

      // Start polling for status
      pollApifyStatus(data.runId)
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  const pollApifyStatus = async (runId) => {
    try {
      const response = await fetch('/.netlify/functions/apify-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ runId })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Scraping failed during execution')
      }

      if (data.status === 'SUCCEEDED') {
        if (data.count === 0) {
          throw new Error('Scraping finished, but 0 reels were matched. Loosen your geographic filter.')
        }
        await fetchReels()
        setShowConfetti(true)
        setTimeout(() => setShowConfetti(false), 5000)
        setLoading(false)
      } else {
        // Still running, wait 3 seconds and poll again
        setTimeout(() => pollApifyStatus(runId), 3000)
      }
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  const handleSoftDelete = async (id, index) => {
    // Optimistic UI update
    const updatedReels = [...reels]
    updatedReels[index].deleted = true
    setReels(updatedReels)

    try {
      const response = await fetch('/.netlify/functions/sheet-proxy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ action: 'soft_delete', rowId: id })
      })
      
      if (!response.ok) {
        throw new Error('Failed to update Google Sheet')
      }
    } catch (err) {
      // Revert on failure
      alert(err.message)
      const reverted = [...reels]
      reverted[index].deleted = false
      setReels(reverted)
    }
  }

  if (!hasSettings) {
    return (
      <div className="flex h-[80vh] flex-col items-center justify-center text-center animate-fade-in-up px-4">
        <div className="mb-6 rounded-full bg-red-500/10 p-4 border border-red-500/20">
          <AlertTriangle className="text-red-500" size={48} />
        </div>
        <h2 className="text-2xl font-bold mb-2">Configuration Required</h2>
        <p className="text-gray-400 max-w-md mb-6">
          You need to configure your Apify Token and Google Sheets URL before you can start scraping.
        </p>
        <Link to="/settings" className="rounded-lg bg-instagram-gradient px-6 py-3 font-semibold text-white shadow-lg transition-transform hover:scale-105">
          Go to Settings
        </Link>
      </div>
    )
  }

  return (
    <div className="animate-fade-in-up">
      {showConfetti && <Confetti recycle={false} numberOfPieces={400} />}
      
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold">Trending Reels</h2>
          <p className="text-gray-400 mt-1">Discover viral content matching your criteria.</p>
        </div>
        
        <button
          onClick={handleScrape}
          disabled={loading}
          className={`flex items-center justify-center gap-2 rounded-full px-8 py-3 font-bold text-white shadow-lg transition-all ${
            loading 
              ? 'animate-pulse-gradient bg-[length:200%_auto] cursor-not-allowed opacity-90' 
              : 'bg-instagram-gradient hover:scale-105 active:scale-95'
          }`}
        >
          {loading ? (
            <>
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
              <span>Scraping... (Takes ~30s)</span>
            </>
          ) : (
            <>
              <Play fill="currentColor" size={20} />
              <span>Scrape Now</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="mb-6 rounded-lg bg-red-500/10 p-4 text-red-400 border border-red-500/20 flex items-center gap-3">
          <AlertTriangle size={20} />
          <p>{error}</p>
        </div>
      )}

      <div className="rounded-xl border border-gray-800 bg-[#121212] overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-black/50 text-gray-400">
              <tr>
                <th className="px-6 py-4 font-medium">Reel URL</th>
                <th className="px-6 py-4 font-medium">Views</th>
                <th className="px-6 py-4 font-medium">Likes</th>
                <th className="px-6 py-4 font-medium">Location</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence>
                {reels.length === 0 && !loading && (
                  <motion.tr initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <td colSpan="5" className="px-6 py-12 text-center text-gray-500">
                      No reels found yet. Click "Scrape Now" to begin.
                    </td>
                  </motion.tr>
                )}
                {reels.map((reel, index) => !reel.deleted && (
                  <motion.tr
                    key={reel.id || index}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 100 }}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                    className="border-t border-gray-800/50 hover:bg-gray-800/20 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <a href={reel.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-instagram-pink hover:underline">
                        <ExternalLink size={16} />
                        View on Insta
                      </a>
                    </td>
                    <td className="px-6 py-4 font-medium">{reel.viewCount?.toLocaleString() || 'N/A'}</td>
                    <td className="px-6 py-4 text-gray-300">{reel.likeCount?.toLocaleString() || 'N/A'}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1 text-gray-400">
                        <MapPin size={14} />
                        {reel.location || 'Unknown'}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleSoftDelete(reel.id, index)}
                        className="rounded p-2 text-gray-500 hover:bg-red-500/10 hover:text-red-500 transition-colors"
                        title="Delete from view (Soft delete in Sheet)"
                      >
                        <Trash2 size={18} />
                      </button>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
