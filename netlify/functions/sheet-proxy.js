const { createClient } = require('@supabase/supabase-js')
const axios = require('axios')

exports.handler = async (event, context) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' }
  }

  try {
    const authHeader = event.headers.authorization
    if (!authHeader) return { statusCode: 401, body: 'Unauthorized' }
    const token = authHeader.replace('Bearer ', '')

    const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } }
    })

    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) throw new Error('Unauthorized')

    const body = JSON.parse(event.body)
    const { action, rowId } = body

    if (action === 'soft_delete') {
      // 1. Update Supabase
      const { error: dbError } = await supabase
        .from('reels')
        .update({ deleted: true })
        .eq('id', rowId)
        .eq('user_id', user.id)

      if (dbError) throw dbError

      // 2. Update Google Sheet
      const { data: settings } = await supabase
        .from('user_settings')
        .select('google_apps_script_url')
        .eq('user_id', user.id)
        .single()

      if (settings && settings.google_apps_script_url) {
        try {
          await axios.post(settings.google_apps_script_url, {
            action: 'soft_delete',
            rowId: rowId
          })
        } catch (e) {
          console.error('Failed to sync soft delete to Sheets:', e.message)
        }
      }

      return { statusCode: 200, body: JSON.stringify({ success: true }) }
    }

    return { statusCode: 400, body: 'Invalid action' }
  } catch (error) {
    return { statusCode: 500, body: JSON.stringify({ error: error.message }) }
  }
}
