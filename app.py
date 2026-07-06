import os
import time
import requests
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# In-memory cache for release notes
# Cache structure: {'timestamp': float, 'data': list}
FEED_CACHE = {
    'timestamp': 0.0,
    'data': None
}
CACHE_DURATION_SECONDS = 600  # 10 minutes
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    """Fetches the Atom feed and parses it into a structured list of entries."""
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
    
    # Fetch from Google Cloud feeds
    response = requests.get(FEED_URL, headers=headers, timeout=15)
    response.raise_for_status()
    
    # Parse XML
    root = ET.fromstring(response.content)
    
    # Define Atom namespace
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    
    # Find all entry elements
    for entry_node in root.findall('atom:entry', ns):
        # Extract title
        title_node = entry_node.find('atom:title', ns)
        title = title_node.text.strip() if title_node is not None and title_node.text else "Release Note"
        
        # Extract ID
        id_node = entry_node.find('atom:id', ns)
        entry_id = id_node.text.strip() if id_node is not None and id_node.text else ""
        
        # Extract updated timestamp
        updated_node = entry_node.find('atom:updated', ns)
        updated = updated_node.text.strip() if updated_node is not None and updated_node.text else ""
        
        # Extract alternate link
        link_node = entry_node.find("atom:link[@rel='alternate']", ns)
        if link_node is None:
            # Fallback to any link
            link_node = entry_node.find('atom:link', ns)
        
        link = link_node.attrib.get('href', '').strip() if link_node is not None else ""
        
        # Extract content (HTML)
        content_node = entry_node.find('atom:content', ns)
        content = content_node.text if content_node is not None and content_node.text else ""
        
        entries.append({
            'id': entry_id,
            'title': title,
            'updated': updated,
            'link': link,
            'content': content
        })
        
    return entries

@app.route('/')
def index():
    """Serves the main application page."""
    return render_template('index.html')

@app.route('/api/release-notes', methods=['GET'])
def get_release_notes():
    """API endpoint to get release notes. Supports explicit refresh via query parameter."""
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    # Check if cache is valid and not forced to refresh
    if not force_refresh and FEED_CACHE['data'] is not None:
        if current_time - FEED_CACHE['timestamp'] < CACHE_DURATION_SECONDS:
            return jsonify({
                'source': 'cache',
                'cached_at': FEED_CACHE['timestamp'],
                'data': FEED_CACHE['data']
            })
            
    try:
        # Fetch fresh data
        entries = fetch_and_parse_feed()
        
        # Update cache
        FEED_CACHE['data'] = entries
        FEED_CACHE['timestamp'] = current_time
        
        return jsonify({
            'source': 'network',
            'cached_at': current_time,
            'data': entries
        })
    except Exception as e:
        # If network fetch fails but we have cached data, return the cache with a warning
        if FEED_CACHE['data'] is not None:
            return jsonify({
                'source': 'cache_fallback_error',
                'cached_at': FEED_CACHE['timestamp'],
                'error': str(e),
                'data': FEED_CACHE['data']
            }), 200
        
        return jsonify({
            'error': f'Failed to fetch release notes: {str(e)}'
        }), 500

if __name__ == '__main__':
    # Run the Flask app locally
    app.run(debug=True, host='127.0.0.1', port=5000)
