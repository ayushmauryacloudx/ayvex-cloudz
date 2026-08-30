import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, Link, useNavigate, useLocation } from 'react-router';
import { useAuth } from './contexts/AuthContext';
import { collection, query, orderBy, onSnapshot, where, doc, deleteDoc } from 'firebase/firestore';
import { initFirebase } from './lib/firebase';
import { 
  LogOut,
  Hexagon,
  MessageSquare,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  FileText,
  X
} from 'lucide-react';
import { cn } from './lib/utils';

// Page imports
import ChatWindow from './pages/ChatWindow';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex items-center justify-center h-screen bg-[#030014] text-neutral-400">Loading...</div>;
  if (!user) return <Navigate to="/login" />;
  return <>{children}</>;
};

const Layout = ({ children }: { children: React.ReactNode }) => {
  const { signOut, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [chats, setChats] = useState<{id: string, title: string}[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth > 768);

  useEffect(() => {
    if (!user) return;
    
    let isMounted = true;
    let unsubscribe: (() => void) | undefined;
    
    const loadChats = async () => {
      try {
        const { db } = await initFirebase();
        if (!isMounted) return;
        
        const q = query(
          collection(db, 'users', user.uid, 'chats'), 
          orderBy('updatedAt', 'desc')
        );
        unsubscribe = onSnapshot(q, (snapshot) => {
          const loadedChats = snapshot.docs.map(doc => ({
            id: doc.id,
            title: doc.data().title || 'New Chat'
          }));
          setChats(loadedChats);
        }, (error) => {
          console.error("Firestore snapshot error:", error);
        });
      } catch (err) {
        console.error("Error loading chats:", err);
      }
    };
    
    loadChats();
    
    return () => {
      isMounted = false;
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [user]);

  // Close sidebar on mobile when navigating
  useEffect(() => {
    if (window.innerWidth <= 768) {
      setSidebarOpen(false);
    }
  }, [location.pathname]);

  const handleDeleteChat = async (e: React.MouseEvent, chatId: string) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!user) return;
    
    // Check if we're deleting the active chat, if so navigate to home
    if (location.pathname === `/c/${chatId}`) {
      navigate('/');
    }
    
    try {
      const { db } = await initFirebase();
      await deleteDoc(doc(db, 'users', user.uid, 'chats', chatId));
    } catch (error) {
      console.error("Error deleting chat:", error);
    }
  };

  return (
    <div className="flex fixed inset-0 bg-[#030014] text-neutral-100 font-sans selection:bg-indigo-500/30 overflow-hidden">
      {/* Background ambient glows */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-violet-600/20 rounded-full blur-[120px] pointer-events-none" />

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/60 z-30 md:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={cn(
          "border-r border-white/5 bg-[#030014]/95 backdrop-blur-2xl flex flex-col absolute md:relative z-40 h-full transition-all duration-300 ease-in-out shrink-0 overflow-hidden",
          sidebarOpen ? "w-72 translate-x-0" : "w-0 -translate-x-full md:translate-x-0 border-transparent"
        )}
      >
        {/* Inner fixed-width container prevents content squishing during animation */}
        <div className="w-72 h-full flex flex-col">
          <div className="p-4 flex flex-col gap-4 border-b border-white/5 shrink-0">
            <div className="flex items-center gap-3 text-indigo-400 px-2 py-2">
              <div className="bg-white/5 p-1 rounded-lg shadow-[0_0_15px_rgba(79,70,229,0.3)]">
                <img src="/logo.png" alt="AYVEX" className="w-6 h-6 object-contain" />
              </div>
              <span className="font-bold tracking-wide text-lg text-neutral-100">AYVEX</span>
            </div>
          </div>

          <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto min-h-0">
            <div className="px-3 mb-2 text-xs font-mono text-neutral-500 uppercase tracking-widest">Recent Chats</div>
            {chats.map((chat) => {
              const isActive = location.pathname === `/c/${chat.id}`;
              return (
                <Link
                  key={chat.id}
                  to={`/c/${chat.id}`}
                  className={cn(
                    "group flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-all duration-300 w-full overflow-hidden",
                    isActive 
                      ? "bg-gradient-to-r from-indigo-600/20 to-violet-600/20 text-indigo-300 font-medium border border-indigo-500/20 shadow-[0_0_15px_rgba(79,70,229,0.1)]" 
                      : "text-neutral-400 hover:text-neutral-200 hover:bg-white/5 border border-transparent"
                  )}
                >
                  <div className="flex items-center gap-3 truncate min-w-0">
                    <MessageSquare className={cn("w-4 h-4 shrink-0", isActive ? "text-indigo-400" : "")} />
                    <span className="truncate">{chat.title}</span>
                  </div>
                  <button
                    onClick={(e) => handleDeleteChat(e, chat.id)}
                    className={cn(
                      "p-1 rounded-md transition-all duration-200 shrink-0 opacity-0 group-hover:opacity-100",
                      isActive 
                        ? "text-indigo-400 hover:text-indigo-200 hover:bg-indigo-500/20" 
                        : "text-neutral-500 hover:text-neutral-300 hover:bg-white/10"
                    )}
                    title="Delete Chat"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </Link>
              );
            })}
          </nav>
          
          <div className="p-4 border-t border-white/5 shrink-0 flex flex-col gap-2">
            {location.pathname !== '/' && (
              <button 
                onClick={() => navigate('/')}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-indigo-300 hover:text-indigo-200 hover:bg-indigo-500/10 border border-indigo-500/20 w-full transition-all duration-200"
              >
                <Plus className="w-4 h-4" />
                New Chat
              </button>
            )}
            <button 
              onClick={signOut}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-neutral-500 hover:text-neutral-300 hover:bg-white/5 border border-transparent w-full transition-all duration-200"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden relative z-10 min-w-0">
        {/* Toggle Sidebar Button */}
        <div className="absolute top-4 left-4 z-20">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-neutral-200 rounded-lg border border-white/10 transition-colors backdrop-blur-md shadow-lg"
          >
            {sidebarOpen ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeftOpen className="w-5 h-5" />}
          </button>
        </div>

        <div className="flex-1 overflow-hidden p-4 md:p-6 lg:p-8 pt-20 md:pt-6 relative">
          <div className="max-w-5xl mx-auto h-full pl-0 md:pl-10">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
};

const Login = () => {
  const { signIn, user } = useAuth();
  const [error, setError] = useState<string | null>(null);

  if (user) return <Navigate to="/" />;

  const handleSignIn = async () => {
    try {
      setError(null);
      await signIn();
    } catch (err: any) {
      if (err.code === 'auth/unauthorized-domain') {
        setError('Error: This domain is not authorized in Firebase. Please add this URL to Firebase Console > Authentication > Settings > Authorized domains.');
      } else {
        setError(err.message || 'An error occurred during sign in.');
      }
    }
  };

  return (
    <div className="flex fixed inset-0 items-center justify-center bg-[#030014] text-neutral-100 font-sans overflow-hidden">
      {/* Background ambient glows */}
      <div className="absolute top-1/4 left-1/4 w-[40%] h-[40%] bg-indigo-600/30 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[40%] h-[40%] bg-violet-600/30 rounded-full blur-[150px] pointer-events-none" />
      
            {/* Top Header for Login Page */}
      <div className="absolute top-0 left-0 w-full p-6 flex items-center gap-3 z-20">
        <div className="p-1.5 bg-white/5 rounded-lg shadow-[0_0_15px_rgba(79,70,229,0.3)] border border-white/10">
          <img src="/logo.png" alt="AYVEX" className="w-6 h-6 object-contain" />
        </div>
        <span className="font-bold tracking-wide text-lg text-neutral-100">AYVEX</span>
      </div>

      <div className="max-w-sm w-full p-8 border border-white/10 rounded-2xl bg-white/5 backdrop-blur-2xl shadow-2xl flex flex-col items-center relative z-10">
        <div className="p-2 bg-white/5 rounded-2xl mb-6 shadow-[0_0_30px_rgba(79,70,229,0.3)]">
          <img src="/logo.png" alt="AYVEX" className="w-12 h-12 object-contain" />
        </div>
        <h1 className="text-3xl font-bold mb-2 text-white tracking-wide">AYVEX</h1>
        <p className="text-neutral-400 text-center text-sm mb-4">
          Your intelligent chat assistant.
        </p>
        
        {error && (
          <div className="w-full bg-red-500/20 border border-red-500/50 text-red-200 text-xs p-3 rounded-lg mb-4 text-center">
            {error}
          </div>
        )}

        <button
          onClick={handleSignIn}
          className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:opacity-90 font-medium py-3 px-4 rounded-xl transition-all duration-200 shadow-[0_0_20px_rgba(79,70,229,0.3)] hover:shadow-[0_0_30px_rgba(79,70,229,0.5)]"
        >
          Sign in with Google
        </button>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<ProtectedRoute><Layout><ChatWindow /></Layout></ProtectedRoute>} />
      <Route path="/c/:chatId" element={<ProtectedRoute><Layout><ChatWindow /></Layout></ProtectedRoute>} />
    </Routes>
  );
}
