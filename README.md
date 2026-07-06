# BigQuery Release Notes Live Tracker

A modern, high-performance web application built with **Python Flask** and vanilla **HTML, CSS, and JavaScript** that fetches, parses, categorizes, and tracks Google Cloud BigQuery release notes in real time. It features a premium, responsive dashboard with a dark cyber-theme, instant filtering, and Twitter/X integration for sharing updates.

## 🚀 Key Features

- **Live RSS Fetching**: Connects directly to the Google Cloud Feed (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`) to retrieve the latest updates.
- **Smart Update Splitting**: Daily logs (which may contain multiple distinct features, changes, or deprecations) are split and rendered as independent cards for cleaner reading and precise sharing.
- **Intelligent Categorization**: Auto-categorizes release entries into standard types (Features, Changes, Deprecations, Fixes, Notices) with dynamic, color-coded badges.
- **Instant Search & Filters**: Search release notes by keyword or filter updates by category chips with smooth CSS transitions.
- **In-Memory Caching**: Implements a 10-minute caching mechanism in the Flask backend to avoid rate-limiting and accelerate page loads, with an optional manual override via the "Refresh" button.
- **Premium Twitter/X Integration**: Composes an optimized, copy-ready draft with relevant emojis, hashtags, and links, verifying Twitter's 280-character limit before redirecting the user to a Twitter Web Intent.
- **Responsive & Beautiful Design**: Crafted with a premium dark-themed design system, glassmorphism card panels, pulsing status dots, and custom spinner indicators.

---

## 🛠️ Tech Stack

- **Backend**: Python 3.12, Flask, Requests, XML ElementTree
- **Frontend**: Vanilla HTML5, Vanilla CSS3 (custom HSL variables, grid layout, animations), Vanilla JavaScript (async fetch, DOMParser, event listeners)

---

## 💻 Setup & Run Instructions

### 1. Install Python
Ensure that Python 3.12 (or higher) is installed on your computer.

### 2. Install Dependencies
Clone the repository, open a terminal in the project directory, and install the required libraries:
```bash
pip install -r requirements.txt
```

### 3. Run the Flask Server
Start the local server by running:
```bash
python app.py
```

### 4. Access the Application
Open your web browser and navigate to:
```
http://127.0.0.1:5000
```

---

## 📂 Project Structure

- [app.py](file:///C:/Users/annao/OneDrive/Desktop/gy2-projects/my-first-project/agy-cli-projects/app.py): Core Flask application serving files, fetching the Atom feed, caching, and serving parsed JSON.
- [templates/index.html](file:///C:/Users/annao/OneDrive/Desktop/gy2-projects/my-first-project/agy-cli-projects/templates/index.html): Semantic HTML template with control inputs, stats, feed panels, and compose modal.
- [static/css/style.css](file:///C:/Users/annao/OneDrive/Desktop/gy2-projects/my-first-project/agy-cli-projects/static/css/style.css): Main stylesheet with design variables, dark layout, animations, and custom scrollbars.
- [static/js/app.js](file:///C:/Users/annao/OneDrive/Desktop/gy2-projects/my-first-project/agy-cli-projects/static/js/app.js): Client-side controller orchestrating feed retrieval, search filtering, character limit logic, and Twitter intents.
