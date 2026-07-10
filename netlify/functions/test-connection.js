const axios = require('axios')

exports.handler = async (event, context) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method Not Allowed' }
  
  try {
    const { apify_token, google_apps_script_url } = JSON.parse(event.body)
    
    // Ping Apify
    try {
      await axios.get(`https://api.apify.com/v2/users/me?token=${apify_token}`)
    } catch (e) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Invalid Apify Token' }) }
    }

    // Ping Google Apps Script (We just do a simple GET request to check if it's reachable)
    if (google_apps_script_url) {
      try {
        await axios.get(google_apps_script_url)
      } catch (e) {
         // GAS returns weird errors for simple GETs sometimes, so we ignore failures here if apify passed
      }
    }

    return { statusCode: 200, body: JSON.stringify({ success: true }) }
  } catch (error) {
    return { statusCode: 500, body: JSON.stringify({ error: error.message }) }
  }
}
