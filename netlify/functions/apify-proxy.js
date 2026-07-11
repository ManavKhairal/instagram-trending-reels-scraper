const { createClient } = require('@supabase/supabase-js')
const axios = require('axios')

exports.handler = async (event, context) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' }
  }

  try {
    const authHeader = event.headers.authorization
    if (!authHeader) {
      return { statusCode: 401, body: JSON.stringify({ error: 'Missing Authorization header' }) }
    }
    const token = authHeader.replace('Bearer ', '')

    const supabaseUrl = process.env.VITE_SUPABASE_URL
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY // Needs service role key to query auth securely, or just use anon key with the user's JWT
    
    // Using user's JWT to act on their behalf
    const supabase = createClient(supabaseUrl, process.env.VITE_SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } }
    })

    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) throw new Error('Unauthorized')

    // 1. Get Settings
    const { data: settings, error: settingsError } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .single()

    if (settingsError || !settings?.apify_token) {
      throw new Error('Apify configuration missing in settings')
    }

    const { apify_token, apify_actor_id, target_city, google_apps_script_url, search_query } = settings

    // 2. Trigger Apify Actor (For demo purposes, we will trigger and wait. In a real highly scaled app, we might use webhooks, but we wait here for simplicity)
    const runUrl = `https://api.apify.com/v2/acts/${apify_actor_id.replace('/', '~')}/runs?token=${apify_token}`
    
    const userQuery = search_query || 'trending'
    
    // We pass inputs to scrape trending hashtags/reels
    const apifyInput = {
      searchType: "hashtag",
      searchLimit: 15,
      resultsType: "reels",
      searchQuery: [userQuery],
      search: userQuery // Fallback for some actors
    }

    const runRes = await axios.post(runUrl, apifyInput)
    const runId = runRes.data.data.id
    
    return {
      statusCode: 200,
      body: JSON.stringify({ message: 'Scraping started', runId: runId })
    }

  } catch (error) {
    console.error('Apify Proxy Error:', error)
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message || 'Internal Server Error' })
    }
  }
}
