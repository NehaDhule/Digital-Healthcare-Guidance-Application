import React, { useState, useEffect, useMemo } from 'react';
import './App.css';
import healthApiService from './healthApiService';

/* ── Content Type Icons & Colors ────────────────────────────── */

const CONTENT_TYPE_META = {
  article:   { icon: '📰', label: 'Article',  color: '#2563eb' },
  blog:      { icon: '✍️', label: 'Blog',     color: '#0891b2' },
  faq:       { icon: '❓', label: 'FAQ',      color: '#16a34a' },
  tip:       { icon: '💡', label: 'Tip',      color: '#ea580c' },
  news:      { icon: '📺', label: 'News',     color: '#dc2626' },
  awareness: { icon: '🔔', label: 'Awareness', color: '#7c3aed' },
};

/* ── Component ─────────────────────────────────────────────── */

const HealthResourcesPage = () => {
  const [items, setItems] = useState([]); // Fetched published content
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [activeCategory, setActiveCategory] = useState('all');
  const [expandedItemId, setExpandedItemId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [bookmarked, setBookmarked] = useState(() => {
    try { return JSON.parse(localStorage.getItem('hr_bookmarks') || '[]'); } catch { return []; }
  });

  // Fetch published content on mount
  useEffect(() => {
    const loadContent = async () => {
      try {
        setLoading(true);
        setError('');
        const data = await healthApiService.getPublishedContent();
        setItems(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Failed to load published content:', err);
        setError('Unable to load published content. Admin can publish articles from Admin - Content section.');
        setItems([]);
      } finally {
        setLoading(false);
      }
    };
    loadContent();
  }, []);

  // Extract unique categories from fetched content
  const categories = useMemo(() => {
    const cats = new Set(items.map(item => item.category || 'general'));
    return ['all', ...Array.from(cats).sort()];
  }, [items]);

  // Filter content by category and search query
  const filteredItems = useMemo(() => {
    let filtered = items;
    
    // Filter by category
    if (activeCategory !== 'all') {
      filtered = filtered.filter(item => item.category === activeCategory);
    }
    
    // Filter by search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(item => 
        (item.title || '').toLowerCase().includes(q) ||
        (item.summary || '').toLowerCase().includes(q) ||
        (item.body || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q) ||
        (Array.isArray(item.tags) && item.tags.some(tag => tag.toLowerCase().includes(q)))
      );
    }
    
    return filtered;
  }, [items, activeCategory, searchQuery]);

  const toggleBookmark = (itemId) => {
    setBookmarked(prev => {
      const next = prev.includes(itemId) ? prev.filter(id => id !== itemId) : [...prev, itemId];
      localStorage.setItem('hr_bookmarks', JSON.stringify(next));
      return next;
    });
  };

  return (
    <div className="hr-page">
      {/* Header */}
      <div className="page-banner" style={{'--banner-accent': '#0ea5e9'}}>
        <span className="page-banner-icon">📚</span>
        <div className="page-banner-text">
          <h2 className="page-banner-title">Health Resources</h2>
          <p className="page-banner-sub">Curated content from Admin to help you make informed decisions.</p>
        </div>
        <div className="hr-search-box">
          <span className="hr-search-icon">🔍</span>
          <input
            type="text"
            placeholder="Search articles, topics, tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="hr-search-input"
          />
        </div>
      </div>

      {/* Loading / Error States */}
      {loading && <div style={{ padding: '20px', textAlign: 'center', color: '#64748b' }}>📥 Loading content...</div>}
      {error && <div style={{ padding: '20px', background: '#fef2f2', color: '#991b1b', borderRadius: 8, margin: '0 20px 20px' }}>⚠️ {error}</div>}

      {/* Category Tabs */}
      {!loading && (
        <div className="hr-categories">
          {categories.map(cat => {
            const displayLabel = cat === 'all' ? 'All Content' : cat.charAt(0).toUpperCase() + cat.slice(1);
            const count = cat === 'all' ? items.length : items.filter(i => i.category === cat).length;
            return (
              <button
                key={cat}
                className={`hr-cat-btn${activeCategory === cat ? ' active' : ''}`}
                onClick={() => { setActiveCategory(cat); setExpandedItemId(null); setSearchQuery(''); }}
                style={activeCategory === cat ? { background: '#0ea5e9', borderColor: '#0ea5e9', color: '#fff' } : {}}
              >
                <span className="hr-cat-label">{displayLabel} ({count})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Stats Bar */}
      {!loading && (
        <div className="hr-stats-bar">
          <span className="hr-stat-count">
            {filteredItems.length} item{filteredItems.length !== 1 ? 's' : ''} 
            {searchQuery && ` matching "${searchQuery}"`}
          </span>
        </div>
      )}

      {/* Content Items */}
      {!loading && (
        <div className="hr-articles">
          {filteredItems.length === 0 ? (
            <div className="hr-empty">
              {items.length === 0 
                ? '📭 No published content yet. Check back soon!'
                : '🔍 No content matches your search. Try different keywords or browse all categories.'}
            </div>
          ) : (
            filteredItems.map((item) => {
              const itemId = item._id || item.id;
              const isExpanded = expandedItemId === itemId;
              const isSaved = bookmarked.includes(itemId);
              const typeMeta = CONTENT_TYPE_META[item.type] || CONTENT_TYPE_META.article;

              return (
                <div key={itemId} className={`hr-article-card${isExpanded ? ' expanded' : ''}`}>
                  <div className="hr-article-top" onClick={() => setExpandedItemId(isExpanded ? null : itemId)}>
                    <div className="hr-article-meta">
                      <div className="hr-article-tags">
                        <span className="hr-tag" style={{ 
                          color: typeMeta.color, 
                          background: `${typeMeta.color}25`,
                          fontWeight: 600,
                          marginRight: 8
                        }}>
                          {typeMeta.icon} {item.type}
                        </span>
                        {item.category && (
                          <span className="hr-tag" style={{ 
                            color: '#64748b', 
                            background: '#f1f5f9',
                            marginRight: 8
                          }}>
                            📁 {item.category}
                          </span>
                        )}
                        {Array.isArray(item.tags) && item.tags.map(tag => (
                          <span key={tag} className="hr-tag" style={{ 
                            color: '#666',  
                            background: '#e2e8f0',
                            marginRight: 4
                          }}>
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                    <h3 className="hr-article-title">{item.title || 'Untitled'}</h3>
                    {item.summary && <p className="hr-article-summary">{item.summary}</p>}
                    <div className="hr-article-footer">
                      <button
                        className={`hr-bookmark-btn${isSaved ? ' saved' : ''}`}
                        onClick={(e) => { e.stopPropagation(); toggleBookmark(itemId); }}
                        title={isSaved ? 'Remove bookmark' : 'Bookmark'}
                      >
                        {isSaved ? '🔖' : '🏷️'}
                      </button>
                      <span className="hr-expand-hint">
                        {isExpanded ? 'Click to collapse ▲' : 'Click to read more ▼'}
                      </span>
                    </div>
                  </div>
                  {isExpanded && item.body && (
                    <div className="hr-article-body">
                      {item.body.split('\n').map((line, li) => {
                        if (line.startsWith('**') && line.endsWith('**')) {
                          return <h4 key={li} className="hr-body-heading">{line.replace(/\*\*/g, '')}</h4>;
                        }
                        if (line.startsWith('•')) {
                          return <li key={li} className="hr-body-bullet">{line.slice(1).trim()}</li>;
                        }
                        if (line.match(/^\d+\./)) {
                          return <li key={li} className="hr-body-numbered">{line}</li>;
                        }
                        if (line.trim() === '') return <br key={li} />;
                        const parts = line.split(/(\*\*[^*]+\*\*)/g);
                        return (
                          <p key={li} className="hr-body-para">
                            {parts.map((part, pi) =>
                              part.startsWith('**') && part.endsWith('**')
                                ? <strong key={pi}>{part.replace(/\*\*/g, '')}</strong>
                                : part
                            )}
                          </p>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export default HealthResourcesPage;
