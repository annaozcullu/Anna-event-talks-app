// BigQuery Release Notes App Logic

// Global state
let allUpdates = [];
let filteredUpdates = [];
let activeCategory = 'all';
let searchQuery = '';

// DOM Elements
const feedGrid = document.getElementById('feed-grid');
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const emptyState = document.getElementById('empty-state');

const refreshBtn = document.getElementById('refresh-btn');
const retryBtn = document.getElementById('retry-btn');
const clearSearchBtn = document.getElementById('clear-search-btn');
const clearFiltersBtn = document.getElementById('clear-filters-btn');

const searchInput = document.getElementById('search-input');
const filterChips = document.querySelectorAll('.chip');
const statusText = document.getElementById('status-text');
const pulseDot = document.querySelector('.pulse-dot');

// Stat elements
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statDeprecations = document.getElementById('stat-deprecations');
const statLastDate = document.getElementById('stat-last-date');

// Modal elements
const shareModal = document.getElementById('share-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCount = document.getElementById('char-count');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
const postTweetBtn = document.getElementById('post-tweet-btn');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
    refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    retryBtn.addEventListener('click', () => fetchReleaseNotes(true));
    clearFiltersBtn.addEventListener('click', resetFilters);
    
    // Search input interactions
    searchInput.addEventListener('input', handleSearch);
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        clearSearchBtn.style.display = 'none';
        searchQuery = '';
        applyFiltersAndSearch();
    });
    
    // Category chips
    filterChips.forEach(chip => {
        chip.addEventListener('click', () => {
            filterChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            activeCategory = chip.dataset.category;
            applyFiltersAndSearch();
        });
    });

    // Share Modal closing
    closeModalBtn.addEventListener('click', closeShareModal);
    cancelTweetBtn.addEventListener('click', closeShareModal);
    
    // Close modal on click outside content
    shareModal.addEventListener('click', (e) => {
        if (e.target === shareModal) closeShareModal();
    });

    // Character counter for Twitter draft
    tweetTextarea.addEventListener('input', () => {
        const len = tweetTextarea.value.length;
        charCount.textContent = len;
        if (len >= 270) {
            charCount.parentElement.classList.add('warning');
        } else {
            charCount.parentElement.classList.remove('warning');
        }
    });
}

// Fetch notes from Flask API
async function fetchReleaseNotes(forceRefresh = false) {
    showLoading();
    updateConnectionStatus('Syncing...', 'syncing');
    
    try {
        const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        
        // Process data
        processFeedEntries(result.data);
        
        // Update stats
        renderStats();
        
        // Render feed
        applyFiltersAndSearch();
        
        // Update UI status
        const fetchTime = new Date(result.cached_at * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        updateConnectionStatus(`Synced at ${fetchTime}`, 'synced');
        
        if (forceRefresh) {
            showToast('Feed refreshed successfully!', 'success');
        }
    } catch (err) {
        console.error('Error fetching release notes:', err);
        showError(err.message || 'Could not fetch release notes.');
        updateConnectionStatus('Connection error', 'error');
        showToast('Failed to retrieve release notes.', 'error');
    }
}

// Update the sync status pill in header
function updateConnectionStatus(text, status) {
    statusText.textContent = text;
    pulseDot.className = 'pulse-dot';
    
    if (status === 'syncing') {
        pulseDot.classList.add('syncing');
        refreshBtn.classList.add('loading');
    } else if (status === 'error') {
        pulseDot.classList.add('error');
        refreshBtn.classList.remove('loading');
    } else {
        refreshBtn.classList.remove('loading');
    }
}

// Process entries: Google feed entries contain dates, let's split individual <h3> blocks into separate objects
function processFeedEntries(entries) {
    allUpdates = [];
    
    entries.forEach(entry => {
        const parser = new DOMParser();
        const doc = parser.parseFromString(entry.content, 'text/html');
        const children = Array.from(doc.body.children);
        
        let currentUpdate = null;
        
        children.forEach(child => {
            if (child.tagName === 'H3') {
                if (currentUpdate) {
                    allUpdates.push(currentUpdate);
                }
                const typeText = child.textContent.trim();
                currentUpdate = {
                    id: entry.id + '_' + Math.random().toString(36).substring(2, 7),
                    date: entry.title,
                    updatedRaw: entry.updated,
                    link: entry.link,
                    type: typeText,
                    category: mapTypeToCategory(typeText),
                    contentHtml: '',
                    contentText: ''
                };
            } else {
                if (!currentUpdate) {
                    // Headerless text fallback
                    currentUpdate = {
                        id: entry.id + '_headerless',
                        date: entry.title,
                        updatedRaw: entry.updated,
                        link: entry.link,
                        type: 'Update',
                        category: 'changed',
                        contentHtml: '',
                        contentText: ''
                    };
                }
                currentUpdate.contentHtml += child.outerHTML;
                currentUpdate.contentText += child.textContent + ' ';
            }
        });
        
        if (currentUpdate) {
            allUpdates.push(currentUpdate);
        }
        
        // Fallback if feed item was completely empty or had no structured tags
        if (children.length === 0) {
            allUpdates.push({
                id: entry.id,
                date: entry.title,
                updatedRaw: entry.updated,
                link: entry.link,
                type: 'Notice',
                category: 'other',
                contentHtml: entry.content || '<p>See official documentation for details.</p>',
                contentText: entry.content ? doc.body.textContent : 'See official documentation.'
            });
        }
    });
    
    // Clean up contentText (whitespace normalizations)
    allUpdates.forEach(u => {
        u.contentText = u.contentText.replace(/\s+/g, ' ').trim();
    });
}

// Map the H3 type to standard filter categories
function mapTypeToCategory(type) {
    const t = type.toLowerCase();
    if (t.includes('feature') || t.includes('add') || t.includes('new')) return 'feature';
    if (t.includes('deprecated') || t.includes('deprecate')) return 'deprecated';
    if (t.includes('changed') || t.includes('change') || t.includes('update')) return 'changed';
    if (t.includes('resolved') || t.includes('fixed') || t.includes('fix')) return 'resolved';
    return 'other';
}

// Calculate and render stats in top overview panel
function renderStats() {
    statTotal.textContent = allUpdates.length;
    
    const features = allUpdates.filter(u => u.category === 'feature').length;
    statFeatures.textContent = features;
    
    const deprecations = allUpdates.filter(u => u.category === 'deprecated').length;
    statDeprecations.textContent = deprecations;
    
    if (allUpdates.length > 0) {
        // Feed is pre-sorted chronologically, so the first index is the most recent
        statLastDate.textContent = allUpdates[0].date;
    } else {
        statLastDate.textContent = '-';
    }
}

// Handle real-time search input
function handleSearch(e) {
    searchQuery = e.target.value.toLowerCase().trim();
    clearSearchBtn.style.display = searchQuery ? 'block' : 'none';
    applyFiltersAndSearch();
}

// Core filtering logic
function applyFiltersAndSearch() {
    filteredUpdates = allUpdates.filter(update => {
        // Category check
        const matchesCategory = activeCategory === 'all' || update.category === activeCategory;
        
        // Search check
        const matchesSearch = !searchQuery || 
            update.type.toLowerCase().includes(searchQuery) ||
            update.date.toLowerCase().includes(searchQuery) ||
            update.contentText.toLowerCase().includes(searchQuery);
            
        return matchesCategory && matchesSearch;
    });
    
    renderFeed();
}

// Render cards into the grid
function renderFeed() {
    // Hide all states
    loadingState.style.display = 'none';
    errorState.style.display = 'none';
    emptyState.style.display = 'none';
    feedGrid.style.display = 'none';
    
    if (filteredUpdates.length === 0) {
        emptyState.style.display = 'flex';
        return;
    }
    
    feedGrid.innerHTML = '';
    
    filteredUpdates.forEach(update => {
        const card = document.createElement('article');
        card.className = `note-card card-${update.category}`;
        
        // Date icon SVG
        const dateIconSvg = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
        `;
        
        // External link icon SVG
        const extLinkIconSvg = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                <polyline points="15 3 21 3 21 9"></polyline>
                <line x1="10" y1="14" x2="21" y2="3"></line>
            </svg>
        `;
        
        // Twitter/X Logo SVG
        const twitterIconSvg = `
            <svg class="icon-twitter" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
            </svg>
        `;
        
        card.innerHTML = `
            <div class="card-header">
                <span class="tag tag-${update.category}">${update.type}</span>
                <span class="card-date">${dateIconSvg} ${update.date}</span>
            </div>
            <div class="card-body">
                ${update.contentHtml}
            </div>
            <div class="card-actions">
                <a href="${update.link}" target="_blank" rel="noopener noreferrer" class="action-link" title="Open official release notes">
                    <span>Details</span>
                    ${extLinkIconSvg}
                </a>
                <button class="btn btn-tweet btn-tweet-card" title="Tweet about this update">
                    ${twitterIconSvg}
                    <span>Tweet</span>
                </button>
            </div>
        `;
        
        // Hook up the card Tweet button click
        const tweetBtn = card.querySelector('.btn-tweet-card');
        tweetBtn.addEventListener('click', () => openShareModal(update));
        
        feedGrid.appendChild(card);
    });
    
    feedGrid.style.display = 'grid';
}

// Reset filters to default state
function resetFilters() {
    searchInput.value = '';
    clearSearchBtn.style.display = 'none';
    searchQuery = '';
    activeCategory = 'all';
    
    filterChips.forEach(c => c.classList.remove('active'));
    document.querySelector('.chip[data-category="all"]').classList.add('active');
    
    applyFiltersAndSearch();
}

// Show UI States
function showLoading() {
    loadingState.style.display = 'flex';
    errorState.style.display = 'none';
    emptyState.style.display = 'none';
    feedGrid.style.display = 'none';
}

function showError(msg) {
    loadingState.style.display = 'none';
    errorState.style.display = 'flex';
    emptyState.style.display = 'none';
    feedGrid.style.display = 'none';
    errorMessage.textContent = msg;
}

// Open Twitter sharing modal
function openShareModal(update) {
    const draftText = composeTweetDraft(update);
    tweetTextarea.value = draftText;
    charCount.textContent = draftText.length;
    
    if (draftText.length >= 270) {
        charCount.parentElement.classList.add('warning');
    } else {
        charCount.parentElement.classList.remove('warning');
    }
    
    // Set up tweet post action
    postTweetBtn.onclick = () => {
        const text = tweetTextarea.value;
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer');
        closeShareModal();
        showToast('Opening X / Twitter...', 'success');
    };
    
    shareModal.style.display = 'flex';
    tweetTextarea.focus();
}

function closeShareModal() {
    shareModal.style.display = 'none';
}

// Compose Twitter Draft limit check
function composeTweetDraft(update) {
    const categoryEmojis = {
        'feature': '🚀 [Feature]',
        'changed': '🔄 [Update]',
        'deprecated': '⚠️ [Deprecation]',
        'resolved': '✅ [Fix]',
        'other': '📢 [Notice]'
    };
    
    const emoji = categoryEmojis[update.category] || '📢';
    const header = `${emoji} BigQuery Release (${update.date}): `;
    
    // Shorten link (original feed release notes link is long)
    const link = update.link;
    const footer = `\n\n#GoogleCloud #BigQuery\n👉 ${link}`;
    
    // Calculate space for description text (Twitter counts urls as 23 chars)
    // 280 - header length - footer tag/hash length (excluding link placeholder which is 23)
    const rawFooterTextLength = footer.length - link.length + 23; 
    const availableLength = 280 - header.length - rawFooterTextLength - 5; // buffer
    
    let desc = update.contentText;
    if (desc.length > availableLength) {
        desc = desc.substring(0, availableLength - 3) + '...';
    }
    
    return `${header}"${desc}"${footer}`;
}

// Toast notification helper
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = '';
    if (type === 'success') {
        icon = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
        `;
    } else {
        icon = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
        `;
    }
    
    toast.innerHTML = `
        <div style="display: flex; align-items: center; gap: 0.5rem;">
            ${icon}
            <span>${message}</span>
        </div>
    `;
    
    container.appendChild(toast);
    
    // Fade out and remove toast after 3.5s
    setTimeout(() => {
        toast.style.animation = 'slideInToast 0.3s cubic-bezier(0.16, 1, 0.3, 1) reverse forwards';
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }, 3200);
}
