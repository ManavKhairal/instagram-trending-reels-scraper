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

    const requestBody = JSON.parse(event.body)
    const { runId } = requestBody
    
    if (!runId) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Missing runId' }) }
    }

    const supabaseUrl = process.env.VITE_SUPABASE_URL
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

    const { apify_token, target_city, google_apps_script_url } = settings

    // 2. Check Run Status
    const statusUrl = `https://api.apify.com/v2/actor-runs/${runId}?token=${apify_token}`
    const statusRes = await axios.get(statusUrl)
    const status = statusRes.data.data.status

    if (status !== 'SUCCEEDED') {
      if (['FAILED', 'ABORTED', 'TIMED-OUT'].includes(status)) {
        return { statusCode: 400, body: JSON.stringify({ error: `Apify run stopped with status: ${status}. Check Apify dashboard.` }) }
      }
      return { statusCode: 200, body: JSON.stringify({ status: status }) }
    }

    // 3. Process Data since it SUCCEEDED
    const datasetId = statusRes.data.data.defaultDatasetId
    const dataUrl = `https://api.apify.com/v2/datasets/${datasetId}/items?token=${apify_token}`
    const dataRes = await axios.get(dataUrl)
    let rawResults = dataRes.data || []

    if (rawResults.length === 0) {
       return {
         statusCode: 400,
         body: JSON.stringify({ error: 'Scraping finished, but 0 reels were found. The hashtag might be blocked or your Apify actor configuration is wrong. Check Apify dashboard (Runs tab).' })
       }
    }

    // 4. Geographic Filtering
    if (target_city) {
      const regions = target_city.split(',').map(r => r.trim().toLowerCase()).filter(Boolean)
      if (regions.length > 0) {
        rawResults = rawResults.filter(reel => {
          const loc = (reel.location || reel.locationName || '').toLowerCase()
          return regions.some(region => loc.includes(region))
        })
      }
    }

    // 5. Format Data for Supabase
    const formattedReels = rawResults.map(item => ({
      user_id: user.id,
      url: item.url || item.displayUrl,
      view_count: item.viewCount || item.commentsCount || 0, // Fallbacks based on screenshot
      like_count: item.likeCount || 0,
      location: item.location || item.locationName || 'Unknown',
      raw_data: item
    }))

    // 6. Save to Supabase
    if (formattedReels.length > 0) {
      const { error: insertError } = await supabase
        .from('reels')
        .insert(formattedReels)
        .select()
        
      if (insertError) {
        console.error('Error inserting into Supabase:', insertError)
      }
    }

    // 7. Push to Google Sheets (Optional)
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
      body: JSON.stringify({ status: 'SUCCEEDED', count: formattedReels.length })
    }

  } catch (error) {
    console.error('Apify Status Check Error:', error)
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message || 'Internal Server Error' })
    }
  }
}
