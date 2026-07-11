import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { Save, CheckCircle2, AlertCircle } from 'lucide-react'

export default function Settings({ session }) {
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState({ type: '', message: '' })
  
  const [settings, setSettings] = useState({
    apify_token: '',
    apify_actor_id: 'apify/instagram-scraper',
    google_apps_script_url: '',
    target_city: '',
    search_query: 'trending'
  })

  useEffect(() => {
    fetchSettings()
  }, [session])

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle()

      if (error && error.code !== 'PGRST116') throw error
      
      if (data) {
        setSettings({
          apify_token: data.apify_token || '',
          apify_actor_id: data.apify_actor_id || 'apify/instagram-scraper',
          google_apps_script_url: data.google_apps_script_url || '',
          target_city: data.target_city || '',
          search_query: data.search_query || 'trending'
        })
      }
    } catch (error) {
      console.error('Error loading settings', error)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setSettings(prev => ({ ...prev, [name]: value }))
  }

  const saveSettings = async (e) => {
    e.preventDefault()
    setLoading(true)
    setStatus({ type: '', message: '' })

    try {
      const updates = {
        user_id: session.user.id,
        ...settings,
        updated_at: new Date()
      }

      const { error } = await supabase
        .from('user_settings')
        .upsert(updates, { onConflict: 'user_id' })

      if (error) throw error
      setStatus({ type: 'success', message: 'Settings saved successfully.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setLoading(false)
    }
  }

  const testConnection = async () => {
    setLoading(true)
    setStatus({ type: 'testing', message: 'Testing connections...' })
    try {
      // Pings Netlify proxy function
      const response = await fetch('/.netlify/functions/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apify_token: settings.apify_token,
          google_apps_script_url: settings.google_apps_script_url
        })
      })
      const result = await response.json()
      
      if (response.ok) {
        setStatus({ type: 'success', message: 'System Ready! Connections established.' })
      } else {
        setStatus({ type: 'error', message: result.error || 'Connection failed. Please check your credentials.' })
      }
    } catch (error) {
      setStatus({ type: 'error', message: 'Failed to reach backend proxy.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl animate-fade-in-up">
      <h2 className="text-2xl font-bold mb-6">Pipeline Configuration</h2>
      
      {status.message && (
        <div className={`mb-6 flex items-center gap-3 rounded-lg p-4 ${status.type === 'success' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : status.type === 'error' ? 'bg-red-500/10 text-red-400 border border-red-500/20' : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'}`}>
          {status.type === 'success' ? <CheckCircle2 /> : <AlertCircle className={status.type === 'testing' ? 'animate-pulse' : ''} />}
          <p>{status.message}</p>
        </div>
      )}

      <form onSubmit={saveSettings} className="space-y-6 rounded-xl border border-gray-800 bg-[#121212] p-6 shadow-xl">
        
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-instagram-pink">Apify Configuration</h3>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Apify API Token</label>
            <input
              type="password"
              name="apify_token"
              value={settings.apify_token}
              onChange={handleChange}
              placeholder="apify_api_..."
              className="w-full rounded-lg border border-gray-700 bg-black py-2 px-4 text-white focus:border-instagram-pink focus:outline-none focus:ring-1 focus:ring-instagram-pink"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Apify Actor ID</label>
            <input
              type="text"
              name="apify_actor_id"
              value={settings.apify_actor_id}
              onChange={handleChange}
              placeholder="apify/instagram-scraper"
              className="w-full rounded-lg border border-gray-700 bg-black py-2 px-4 text-white focus:border-instagram-pink focus:outline-none focus:ring-1 focus:ring-instagram-pink"
              required
            />
            <p className="mt-1 text-xs text-gray-500">Default: apify/instagram-scraper</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Search Keywords / Topic</label>
            <input
              type="text"
              name="search_query"
              value={settings.search_query}
              onChange={handleChange}
              placeholder="e.g. song cover, coding tips"
              className="w-full rounded-lg border border-gray-700 bg-black py-2 px-4 text-white focus:border-instagram-pink focus:outline-none focus:ring-1 focus:ring-instagram-pink"
              required
            />
            <p className="mt-1 text-xs text-gray-500">What type of trending content do you want? (e.g. "song cover")</p>
          </div>
        </div>

        <div className="h-px bg-gray-800 my-6"></div>

        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-[#34A853]">Google Sheets Integration</h3>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Apps Script Web App URL</label>
            <input
              type="url"
              name="google_apps_script_url"
              value={settings.google_apps_script_url}
              onChange={handleChange}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full rounded-lg border border-gray-700 bg-black py-2 px-4 text-white focus:border-[#34A853] focus:outline-none focus:ring-1 focus:ring-[#34A853]"
              required
            />
          </div>
        </div>

        <div className="h-px bg-gray-800 my-6"></div>

        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-orange-400">Filtering (Save Budget)</h3>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Target Regions / Cities (Comma separated)</label>
            <input
              type="text"
              name="target_city"
              value={settings.target_city}
              onChange={handleChange}
              placeholder="e.g. Mumbai"
              className="w-full rounded-lg border border-gray-700 bg-black py-2 px-4 text-white focus:border-orange-400 focus:outline-none focus:ring-1 focus:ring-orange-400"
            />
            <p className="mt-1 text-xs text-gray-500">Only reels tagged with this location will be saved to Sheets.</p>
          </div>
        </div>

        <div className="pt-4 flex gap-4">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-instagram-gradient py-3 font-semibold text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-70"
          >
            <Save size={20} />
            {loading ? 'Saving...' : 'Save Settings'}
          </button>
          
          <button
            type="button"
            onClick={testConnection}
            disabled={loading || !settings.apify_token || !settings.google_apps_script_url}
            className="flex-1 flex items-center justify-center gap-2 rounded-lg border border-gray-600 bg-transparent py-3 font-semibold text-white hover:bg-gray-800 disabled:opacity-50 transition-colors"
          >
            Test Connection
          </button>
        </div>
      </form>
    </div>
  )
}
