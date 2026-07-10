import React from 'react'

export default function HelpWalkthrough() {
  return (
    <div className="max-w-3xl animate-fade-in-up">
      <h2 className="text-3xl font-bold mb-6 text-transparent bg-clip-text bg-instagram-gradient">Setup Guide & Walkthrough</h2>
      
      <div className="space-y-8 text-gray-300">
        <section className="rounded-xl border border-gray-800 bg-[#121212] p-6 shadow-xl">
          <h3 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-instagram-gradient text-sm font-bold">1</span>
            Apify Configuration (The Scraper)
          </h3>
          <ol className="list-decimal pl-5 space-y-3 text-sm">
            <li>Go to <a href="https://apify.com/" target="_blank" className="text-instagram-pink hover:underline">Apify</a> and create a free account.</li>
            <li>Navigate to Settings {'>'} Integrations to find your <strong>API Token</strong>.</li>
            <li>In this app's Settings page, paste your API token.</li>
            <li>The default Actor ID `apify/instagram-scraper` is already set for you.</li>
          </ol>
        </section>

        <section className="rounded-xl border border-gray-800 bg-[#121212] p-6 shadow-xl">
          <h3 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#34A853] text-sm font-bold">2</span>
            Google Sheets Apps Script (The Database)
          </h3>
          <p className="text-sm mb-4">To enable soft-deleting and row coloring, we use a Google Apps Script Web App.</p>
          <ol className="list-decimal pl-5 space-y-3 text-sm">
            <li>Create a new Google Sheet. Rename the first tab to <strong>Reels</strong>.</li>
            <li>In the menu, click <strong>Extensions {'>'} Apps Script</strong>.</li>
            <li>Replace the code with the script provided below.</li>
            <li>Click <strong>Deploy {'>'} New Deployment</strong>. Choose type "Web App".</li>
            <li>Set "Execute as" to <strong>Me</strong> and "Who has access" to <strong>Anyone</strong>.</li>
            <li>Copy the resulting Web App URL and paste it into this app's Settings.</li>
          </ol>
          
          <div className="mt-4 rounded-lg bg-black p-4 overflow-x-auto text-xs text-gray-400 border border-gray-800">
            <pre><code>{`function doPost(e) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Reels");
  const data = JSON.parse(e.postData.contents);
  
  if (data.action === "soft_delete") {
    // Find the row by ID and update it
    const dataRange = sheet.getDataRange();
    const values = dataRange.getValues();
    for (let i = 1; i < values.length; i++) {
      if (values[i][0] == data.rowId) {
        sheet.getRange(i + 1, 1, 1, sheet.getLastColumn()).setBackground("#ffebee");
        sheet.getRange(i + 1, 5).setValue("Deleted");
        return ContentService.createTextOutput(JSON.stringify({success: true}));
      }
    }
  } else if (data.action === "append") {
    sheet.appendRow([data.id, data.url, data.views, data.location, "Active"]);
    return ContentService.createTextOutput(JSON.stringify({success: true}));
  }
}`}</code></pre>
          </div>
        </section>

        <section className="rounded-xl border border-gray-800 bg-[#121212] p-6 shadow-xl">
          <h3 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-500 text-sm font-bold">3</span>
            Using the App
          </h3>
          <ul className="list-disc pl-5 space-y-3 text-sm">
            <li><strong>Geographic Filtering:</strong> In Settings, you can enter multiple comma-separated locations (e.g., "Delhi, Punjab, Haryana"). Any reels scraped outside these regions will be automatically discarded to save your budget.</li>
            <li><strong>Scraping:</strong> Head to the Dashboard and click "Scrape Now". The app will securely ping Apify, filter the results, send them to Google Sheets, and display them.</li>
            <li><strong>Soft Delete:</strong> Clicking the trash icon removes the reel from your view and marks it as deleted with a red background in your Google Sheet, preserving historical data.</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
