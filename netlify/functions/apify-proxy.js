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

    const { apify_token, apify_actor_id, target_city, google_apps_script_url } = settings

    // 2. Trigger Apify Actor (For demo purposes, we will trigger and wait. In a real highly scaled app, we might use webhooks, but we wait here for simplicity)
    const runUrl = `https://api.apify.com/v2/acts/${apify_actor_id.replace('/', '~')}/runs?token=${apify_token}`
    
    // We pass basic inputs that instagram scrapers generally accept
    const apifyInput = {
      searchType: "hashtag",
      searchLimit: 10,
      resultsType: "reels",
      searchQuery: ["trending"]
    }

    const runRes = await axios.post(runUrl, apifyInput)
    const runId = runRes.data.data.id
    
    // Wait for the run to finish (Apify provides a waitForFinish endpoint)
    const waitUrl = `https://api.apify.com/v2/actor-runs/${runId}?token=${apify_token}&waitForFinish=120`
    const waitRes = await axios.get(waitUrl)
    
    if (waitRes.data.data.status !== 'SUCCEEDED') {
      throw new Error(`Apify run failed with status: ${waitRes.data.data.status}`)
    }

    const datasetId = waitRes.data.data.defaultDatasetId
    const dataUrl = `https://api.apify.com/v2/datasets/${datasetId}/items?token=${apify_token}`
    const dataRes = await axios.get(dataUrl)
    let rawResults = dataRes.data

    // 3. Geographic Filtering
    if (target_city) {
      const regions = target_city.split(',').map(r => r.trim().toLowerCase()).filter(Boolean)
      if (regions.length > 0) {
        rawResults = rawResults.filter(reel => {
          const loc = (reel.location || reel.locationName || '').toLowerCase()
          return regions.some(region => loc.includes(region))
        })
      }
    }

    // 4. Format Data for Supabase
    const formattedReels = rawResults.map(item => ({
      user_id: user.id,
      url: item.url,
      view_count: item.viewCount || 0,
      like_count: item.likeCount || 0,
      location: item.location || item.locationName || 'Unknown',
      raw_data: item
    }))

    // 5. Save to Supabase
    if (formattedReels.length > 0) {
      const { error: insertError } = await supabase
        .from('reels')
        .insert(formattedReels)
        .select() // Return the inserted rows to get their IDs
        
      if (insertError) {
        console.error('Error inserting into Supabase:', insertError)
      }
    }

    // 6. Push to Google Sheets (Optional)
    if (google_apps_script_url && formattedReels.length > 0) {
      for (const reel of formattedReels) {
        try {
          await axios.post(google_apps_script_url, {
            action: 'append',
            url: reel.url,
            views: reel.view_count,
            location: reel.location
          })
        } catch (e) {
          console.error('Failed to append to Google Sheets', e)
        }
      }
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ message: 'Scraping complete', count: formattedReels.length })
    }

  } catch (error) {
    console.error('Apify Proxy Error:', error)
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message || 'Internal Server Error' })
    }
  }
}
