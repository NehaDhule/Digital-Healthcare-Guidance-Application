/**
 * Chat Widget Component
 * Floating chat popup in bottom-right corner with database-backed chat history
 */

import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from './AuthContext';
import './App.css';

const CATEGORIES = [
  { key: 'health', label: 'Ask Health Questions', icon: '🩺', color: '#e8f5e9', accent: '#43a047' },
  { key: 'lifestyle', label: 'Lifestyle Advice', icon: '🌿', color: '#e8f5e9', accent: '#66bb6a' },
  { key: 'diet', label: 'Diet Suggestions', icon: '🍏', color: '#e8f5e9', accent: '#43a047' },
  { key: 'exercise', label: 'Exercise Recommendations', icon: '🏃', color: '#e3f2fd', accent: '#1e88e5' },
];

const QUICK_HELP = [
  { key: 'health', title: 'Ask Health Questions', desc: 'Get answers to your health concerns', icon: '🩺', bg: '#e8f5e9' },
  { key: 'lifestyle', title: 'Lifestyle Advice', desc: 'Receive tips on wellness and habits', icon: '🌿', bg: '#e8f5e9' },
  { key: 'diet', title: 'Diet Suggestions', desc: 'Personalized nutrition and diet tips', icon: '🍏', bg: '#e8f5e9' },
  { key: 'exercise', title: 'Exercise Recommendations', desc: 'Best exercises for your health', icon: '🏃', bg: '#e3f2fd' },
  { key: 'risk', title: 'Risk Explanation', desc: 'Understand health risks and warnings', icon: '⚠️', bg: '#fff3e0' },
  { key: 'doctor', title: 'Doctor Suggestion', desc: 'Find a doctor based on your symptoms', icon: '👨‍⚕️', bg: '#fce4ec' },
];

// Helper function to generate unique chat session ID
const generateChatSessionId = () => {
  return `chat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

const ChatWidget = () => {
  const { user, isAuthenticated } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [chatHistory, setChatHistory] = useState([]);
  const [currentChatId, setCurrentChatId] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [disclaimer, setDisclaimer] = useState('⚠️ This platform provides general health guidance only and does not offer medical diagnosis.');
  const chatEndRef = useRef(null);

  // Load chat history from database on mount
  useEffect(() => {
    if (isAuthenticated) {
      loadChatHistory();
      // Restore previous chat session if exists
      const savedChatId = localStorage.getItem('currentChatId');
      const savedMessages = localStorage.getItem('currentMessages');
      if (savedChatId) {
        setCurrentChatId(savedChatId);
        if (savedMessages) {
          try {
            setMessages(JSON.parse(savedMessages));
          } catch (e) {
            console.error('Failed to restore messages:', e);
          }
        }
      }
    }
  }, [isAuthenticated]);

  // Save current chat session to localStorage whenever it changes
  useEffect(() => {
    if (currentChatId) {
      localStorage.setItem('currentChatId', currentChatId);
    }
  }, [currentChatId]);

  // Save messages to localStorage whenever they change
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem('currentMessages', JSON.stringify(messages));
    }
  }, [messages]);

  // Refresh chat history when widget is maximized
  useEffect(() => {
    if (isMaximized && isAuthenticated) {
      loadChatHistory();
    }
  }, [isMaximized, isAuthenticated]);

  const loadChatHistory = async () => {
    try {
      setLoadingHistory(true);
      const token = localStorage.getItem('token');
      const res = await fetch('/api/ai/chat-history/all', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (data.success && data.chatSessions) {
        setChatHistory(data.chatSessions);
      }
    } catch (error) {
      console.error('Failed to load chat history:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (!isAuthenticated) return null;

  const sendMessage = async (text, category) => {
    const question = text || input.trim();
    if (!question) return;

    const userMsg = { role: 'user', text: question, timestamp: new Date() };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      
      // Create chat session if it doesn't exist (use existing or generate new)
      let chatSessionId = currentChatId || generateChatSessionId();
      if (!currentChatId) {
        setCurrentChatId(chatSessionId);
      }

      // Generate title only for the first message (before AI response)
      const isFirstMessage = messages.length === 0;
      const title = isFirstMessage ? question.substring(0, 50) + (question.length > 50 ? '...' : '') : null;

      // Get AI response
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question, category }),
      });
      const data = await res.json();
      // Store disclaimer separately for header bar
      if (data.disclaimer) {
        setDisclaimer(data.disclaimer);
      }
      const assistantMsg = { 
        role: 'assistant', 
        text: data.answer,
        timestamp: new Date() 
      };
      
      setMessages((prev) => [...prev, assistantMsg]);

      // Save user message (with title only on first message)
      await fetch('/api/ai/chat-history/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          chatSessionId,
          message: question,
          role: 'user',
          ...(title ? { title } : {}),
          category,
        }),
      });

      // Save assistant message (no title, so it appends to existing chat)
      await fetch('/api/ai/chat-history/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          chatSessionId,
          message: data.answer,
          role: 'assistant',
          category,
        }),
      });

      // Refresh chat history after saving messages
      await loadChatHistory();
    } catch (error) {
      console.error('Chat error:', error);
      setMessages((prev) => [...prev, { 
        role: 'assistant', 
        text: 'Sorry, something went wrong. Please try again.',
        timestamp: new Date()
      }]);
    } finally {
      setLoading(false);
    }
  };

  const startNewChat = () => {
    setMessages([]);
    setInput('');
    setCurrentChatId(null);
    setSearchQuery('');
    setDisclaimer('');
    // Clear saved session
    localStorage.removeItem('currentChatId');
    localStorage.removeItem('currentMessages');
  };

  const loadPreviousChat = async (chatSessionId) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/ai/chat-history/${chatSessionId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      const data = await res.json();
      
      if (data.success && data.chatSession) {
        const loadedMessages = data.chatSession.messages.map(msg => ({
          role: msg.role,
          text: msg.content,
          timestamp: msg.timestamp,
        }));
        setMessages(loadedMessages);
        setCurrentChatId(chatSessionId);
        setInput('');
      }
    } catch (error) {
      console.error('Failed to load chat:', error);
    } finally {
      setLoading(false);
    }
  };

  const deletePreviousChat = async (chatSessionId) => {
    try {
      const token = localStorage.getItem('token');
      await fetch(`/api/ai/chat-history/${chatSessionId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      setChatHistory((prev) => prev.filter((c) => c.chatSessionId !== chatSessionId));
      if (currentChatId === chatSessionId) {
        setMessages([]);
        setCurrentChatId(null);
      }
    } catch (error) {
      console.error('Failed to delete chat:', error);
    }
  };



  const handleCategoryClick = (cat) => {
    const prompts = {
      health: 'What are some general tips to maintain good health?',
      lifestyle: 'Give me lifestyle advice for a healthy routine.',
      diet: 'Suggest a balanced diet plan for overall wellness.',
      exercise: 'What exercises do you recommend for daily fitness?',
      risk: 'Explain common health risk factors I should be aware of.',
      doctor: 'What type of doctor should I consult for general wellness?',
    };
    sendMessage(prompts[cat] || 'Tell me about ' + cat, cat);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  // Group chat history by date
  const groupChatsByDate = (chats) => {
    // Filter chats by search query first
    const filteredChats = searchQuery.trim() === '' 
      ? chats 
      : chats.filter(chat => 
          chat.title.toLowerCase().includes(searchQuery.toLowerCase())
        );

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const groups = {
      today: { label: 'Today', chats: [] },
      yesterday: { label: 'Yesterday', chats: [] },
      last7days: { label: 'Last 7 days', chats: [] },
      last30days: { label: 'Last 30 days', chats: [] },
      older: { label: 'Older', chats: [] },
    };

    filteredChats.forEach((chat) => {
      const chatDate = new Date(chat.updatedAt);
      const chatDay = new Date(chatDate.getFullYear(), chatDate.getMonth(), chatDate.getDate());

      if (chatDay.getTime() === today.getTime()) {
        groups.today.chats.push(chat);
      } else if (chatDay.getTime() === yesterday.getTime()) {
        groups.yesterday.chats.push(chat);
      } else if (chatDate > sevenDaysAgo) {
        groups.last7days.chats.push(chat);
      } else if (chatDate > thirtyDaysAgo) {
        groups.last30days.chats.push(chat);
      } else {
        groups.older.chats.push(chat);
      }
    });

    return Object.values(groups).filter((group) => group.chats.length > 0);
  };

  const formatChatTime = (date) => {
    const chatDate = new Date(date);
    const now = new Date();
    const diffMs = now - chatDate;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return chatDate.toLocaleDateString();
  };

  const firstName = user?.name?.split(' ')[0] || 'there';
  const groupedChats = groupChatsByDate(chatHistory);

  return (
    <div className="chat-widget">
      {/* Chat Bubble Button */}
      {!isOpen && (
        <button
          className="chat-widget-bubble"
          onClick={() => setIsOpen(true)}
          aria-label="Open AI Assistant"
          title="AI Assistant"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" width="28" height="28">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm3.5-9c.83 0 1.5-.67 1.5-1.5S16.33 8 15.5 8 14 8.67 14 9.5s.67 1.5 1.5 1.5zm-7 0c.83 0 1.5-.67 1.5-1.5S9.33 8 8.5 8 7 8.67 7 9.5 7.67 11 8.5 11zm3.5 6.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5z"/>
          </svg>
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div className={`chat-widget-window ${isMaximized ? 'maximized' : ''}`}>
          {/* Sidebar - Only show when maximized */}
          {isMaximized && (
            <div className="chat-widget-sidebar">
              <button 
                className="chat-widget-new-chat-btn"
                onClick={startNewChat}
              >
                ➕ New Chat
              </button>
              <div className="chat-widget-search">
                <input
                  type="text"
                  className="chat-widget-search-input"
                  placeholder="Search chats..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="chat-widget-history">
                <h4>Chat History</h4>
                {loadingHistory ? (
                  <p className="no-history">Loading chats...</p>
                ) : chatHistory.length === 0 ? (
                  <p className="no-history">No chats yet</p>
                ) : groupedChats.length === 0 ? (
                  <p className="no-history">No chats match "{searchQuery}"</p>
                ) : (
                  <div className="chat-history-groups">
                    {groupedChats.map((group) => (
                      <div key={group.label} className="chat-history-group">
                        <div className="chat-history-group-label">{group.label}</div>
                        {group.chats.map((chat) => (
                          <div 
                            key={chat.chatSessionId} 
                            className={`chat-history-item ${currentChatId === chat.chatSessionId ? 'active' : ''}`}
                            title={`${chat.title} - ${formatChatTime(chat.updatedAt)}`}
                          >
                            <button 
                              className="chat-history-title"
                              onClick={() => loadPreviousChat(chat.chatSessionId)}
                            >
                              <span className="chat-history-text">💬 {chat.title}</span>
                              <span className="chat-history-time">{formatChatTime(chat.updatedAt)}</span>
                            </button>
                            <button
                              className="chat-history-delete"
                              onClick={() => deletePreviousChat(chat.chatSessionId)}
                              title="Delete chat"
                            >
                              🗑️
                            </button>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Main Chat Area */}
          <div className="chat-widget-main">
          {/* Header */}
          <div className="chat-widget-header">
            <div className="chat-widget-title-section">
              <div className="chat-widget-title">
                <span className="chat-widget-icon">💚</span>
                <span>AI Assistant</span>
              </div>
              {disclaimer && (
                <p className="chat-widget-header-disclaimer">
                  {disclaimer}
                </p>
              )}
            </div>
            <div className="chat-widget-header-actions">
              <button
                className="chat-widget-maximize-btn"
                onClick={() => setIsMaximized(!isMaximized)}
                aria-label={isMaximized ? 'Minimize' : 'Maximize'}
                title={isMaximized ? 'Minimize' : 'Maximize'}
              >
                {isMaximized ? '⊗' : '⧗'}
              </button>
              <button
                className="chat-widget-close"
                onClick={() => setIsOpen(false)}
                aria-label="Close chat"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Messages Container */}
          <div className="chat-widget-messages">
            {messages.length === 0 ? (
              <div className="chat-widget-intro">
                <div className="chat-widget-intro-avatar">💚</div>
                <p><strong>Hi {firstName}!</strong></p>
                <p>I'm here to assist you with your health questions and provide personalized advice.</p>
                <p style={{ fontSize: '0.9em', color: '#666' }}>📊 I can access your profile, health metrics, and medicines to give tailored recommendations.</p>
                <p>What can I help you with today?</p>
              </div>
            ) : (
              <>
                {messages.map((msg, i) => (
                  <div key={i} className={`chat-widget-bubble-msg ${msg.role}`}>
                    {msg.role === 'assistant' && <span className="avatar">💚</span>}
                    <div className="bubble-content">
                      <p>{msg.text}</p>
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="chat-widget-bubble-msg assistant">
                    <span className="avatar">💚</span>
                    <div className="bubble-content">
                      <div className="typing"><span></span><span></span><span></span></div>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </>
            )}
          </div>

          {/* Quick Categories */}
          {messages.length === 0 && (
            <div className="chat-widget-categories">
              {CATEGORIES.slice(0, 3).map((cat) => (
                <button
                  key={cat.key}
                  className="chat-widget-category-btn"
                  onClick={() => handleCategoryClick(cat.key)}
                  disabled={loading}
                >
                  {cat.icon} {cat.label}
                </button>
              ))}
            </div>
          )}

          {/* Input Bar */}
          <form className="chat-widget-input-bar" onSubmit={handleSubmit}>
            <input
              type="text"
              className="chat-widget-input"
              placeholder="Type your question..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            <button 
              type="submit" 
              className="chat-widget-send-btn" 
              disabled={loading || !input.trim()}
            >
              Send
            </button>
          </form>
          </div>
        </div>
      )}


    </div>
  );
};

export default ChatWidget;
