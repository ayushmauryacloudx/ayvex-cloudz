import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router';
import { collection, addDoc, doc, updateDoc, getDoc, getDocs, query, orderBy, serverTimestamp, where } from 'firebase/firestore';
import { initFirebase } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useApi } from '../lib/api';
import { Bot, Send, User, MoreHorizontal, Sparkles, Hexagon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Message {
  id?: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt?: any;
}

export default function ChatWindow() {
  const { chatId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { request } = useApi();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Fetch existing chat messages
  useEffect(() => {
    if (!chatId || !user) {
      setMessages([]);
      return;
    }

    const loadChat = async () => {
      try {
        const { db } = await initFirebase();
        const q = query(
          collection(db, 'users', user.uid, 'chats', chatId, 'messages'),
          orderBy('createdAt', 'asc')
        );
        const snapshot = await getDocs(q);
        const loadedMessages = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Message[];
        setMessages(loadedMessages);
      } catch (error) {
        console.error("Error loading chat:", error);
      }
    };
    loadChat();
  }, [chatId, user]);

  useEffect(() => {
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTo({ top: scrollContainerRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading || !user) return;

    const userText = input.trim();
    setInput('');
    
    // Optimistic UI
    const newUserMessage: Message = { role: 'user', text: userText };
    const currentMessages = [...messages, newUserMessage];
    setMessages(currentMessages);
    setLoading(true);

    try {
      const { db } = await initFirebase();
      let currentChatId = chatId;
      let isNewChat = false;

      if (!currentChatId) {
        // Create new chat document
        const newChatRef = await addDoc(collection(db, 'users', user.uid, 'chats'), {
          title: userText.slice(0, 40) + (userText.length > 40 ? '...' : ''),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        currentChatId = newChatRef.id;
        isNewChat = true;
      } else {
        // Update updated_at
        await updateDoc(doc(db, 'users', user.uid, 'chats', currentChatId), {
          updatedAt: serverTimestamp()
        });
      }

      // Save user message to firestore
      await addDoc(collection(db, 'users', user.uid, 'chats', currentChatId, 'messages'), {
        ...newUserMessage,
        createdAt: serverTimestamp()
      });

      // Call Gemini API
      const response = await request('/chat', 'POST', { messages: currentMessages });

      const assistantMessage: Message = { role: 'assistant', text: response.text };
      
      // Save assistant message to firestore
      await addDoc(collection(db, 'users', user.uid, 'chats', currentChatId, 'messages'), {
        ...assistantMessage,
        createdAt: serverTimestamp()
      });

      setMessages([...currentMessages, assistantMessage]);

      if (isNewChat) {
        navigate(`/c/${currentChatId}`, { replace: true });
      }

    } catch (error) {
      console.error("Failed to send message:", error);
      setMessages([...currentMessages, { role: 'assistant', text: "Sorry, I encountered an error. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#05050f]/80 rounded-3xl border-t border-white/20 border-l border-white/10 border-r border-black/80 border-b border-black/80 backdrop-blur-xl shadow-[0_25px_50px_-12px_rgba(0,0,0,0.7),inset_0_1px_1px_rgba(255,255,255,0.1)] relative overflow-hidden">
      
      {/* Background glow for empty state */}
      {!messages.length && (
        <>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none" />
        </>
      )}

      {/* Header */}
      <div className="px-6 py-4 border-b border-white/5 bg-white/[0.02] flex items-center justify-between z-10 shadow-sm shrink-0">
        <div className="flex items-center gap-3">
                    <div>
            <h2 className="font-bold text-neutral-100 tracking-wide">AYVEX</h2>
            <div className="flex items-center gap-1.5 mt-0.5"><span className="relative flex h-1.5 w-1.5"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span><span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span></span><p className="text-xs text-indigo-300/80 font-medium tracking-wide">AI Engine Online</p></div>
          </div>
        </div>
        <button 
          onClick={async () => {
            if (loading || messages.length === 0) return;
            setLoading(true);
            try {
              const token = await user?.getIdToken();
              const res = await fetch('/api/project-summary', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ 
                  projectData: { name: 'Chat Conversation', technologies: [] },
                  previousEntries: messages.map(m => ({ structuredData: { completed: m.text } }))
                })
              });
              const data = await res.json();
              
              if (data.summary) {
                const assistantMessage: Message = { role: 'assistant', text: `**Conversation Summary & Insights:**\n\n${data.summary}` };
                const currentChatId = chatId || 'new';
                if (currentChatId !== 'new') {
                  await addDoc(collection(db, 'users', user!.uid, 'chats', currentChatId, 'messages'), {
                    ...assistantMessage,
                    createdAt: serverTimestamp()
                  });
                }
                setMessages(prev => [...prev, assistantMessage]);
              }
            } catch (e) {
              console.error("Summary error:", e);
            } finally {
              setLoading(false);
            }
          }}
          disabled={loading || messages.length === 0}
          className={`text-xs flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all ${
            messages.length === 0 
              ? "bg-white/5 border-white/5 text-neutral-500 cursor-not-allowed" 
              : "bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border-indigo-500/30"
          }`}
          title={messages.length === 0 ? "Start a conversation to extract insights" : "Extract insights from this conversation"}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Extract Insights
        </button>
      </div>

      {/* Chat Area */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto p-6 space-y-6 z-10 scroll-smooth">
        {!messages.length && !loading && (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-4">
            <h3 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-white to-neutral-400">
              How can I help you today?
            </h3>
            <p className="text-neutral-500 text-sm max-w-sm">
              Ask me anything. I can help with code, concepts, debugging, or project planning.
            </p>
          </div>
        )}

        {messages.map((msg, i) => (
          <motion.div 
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex gap-4 max-w-3xl ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
          >
            <div className="shrink-0 pt-1">
              {msg.role === 'assistant' ? (
                <div className="w-8 h-8 rounded-lg bg-white/5 shadow-[0_0_10px_rgba(79,70,229,0.2)] p-1 flex items-center justify-center">
                  <img src="/logo.png" alt="AYVEX" className="w-full h-full object-contain" />
                </div>
              ) : (
                <div className="w-8 h-8 rounded-full bg-neutral-800 border border-neutral-700 flex items-center justify-center">
                  <User className="w-4 h-4 text-neutral-400" />
                </div>
              )}
            </div>
            
            <div className={`p-4 rounded-2xl text-sm leading-relaxed ${
              msg.role === 'user' 
                ? 'bg-neutral-800/80 border border-neutral-700/50 text-neutral-200 rounded-tr-sm'
                : 'bg-indigo-950/20 border border-indigo-500/10 text-indigo-100/90 rounded-tl-sm shadow-lg'
            }`}>
              <div className="whitespace-pre-wrap">{msg.text}</div>
            </div>
          </motion.div>
        ))}

        {loading && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-4 max-w-3xl">
            <div className="shrink-0 pt-1">
              <div className="w-8 h-8 rounded-lg bg-white/5 shadow-[0_0_10px_rgba(79,70,229,0.2)] p-1 flex items-center justify-center">
                <img src="/logo.png" alt="AYVEX" className="w-full h-full object-contain animate-pulse" />
              </div>
            </div>
            <div className="p-4 rounded-2xl rounded-tl-sm bg-indigo-950/20 border border-indigo-500/10 flex items-center gap-2">
              <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </motion.div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-white/[0.01] border-t border-white/5 z-10 relative shrink-0">
        <form onSubmit={handleSubmit} className="relative max-w-4xl mx-auto">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message..."
            disabled={loading}
            className="w-full bg-white/[0.03] border border-white/10 text-neutral-200 rounded-2xl pl-5 pr-14 py-4 focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 transition-all placeholder-neutral-600 shadow-inner"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="absolute right-2 top-2 bottom-2 aspect-square bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-xl flex items-center justify-center disabled:opacity-50 disabled:grayscale hover:shadow-[0_0_15px_rgba(79,70,229,0.4)] transition-all duration-300"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
