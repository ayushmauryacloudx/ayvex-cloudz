import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router';
import { useAuth } from '../contexts/AuthContext';
import { doc, getDoc, collection, query, getDocs, orderBy } from 'firebase/firestore';
import { initFirebase } from '../lib/firebase';
import { useApi } from '../lib/api';
import { Sparkles, Activity, AlertCircle, FileText, ChevronRight, Terminal, GitCommit, CheckCircle2, Bot, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function ProjectDetail() {
  const { projectId } = useParams();
  const { user } = useAuth();
  const { request } = useApi();
  
  const [project, setProject] = useState<any>(null);
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [copilotRecommendation, setCopilotRecommendation] = useState<string>('');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotError, setCopilotError] = useState<string>('');
  
  const [summary, setSummary] = useState<string>('');
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string>('');

  useEffect(() => {
    if (!user || !projectId) return;
    
    const fetchProjectData = async () => {
      try {
        const { db } = await initFirebase();
        const projectRef = doc(db, 'users', user.uid, 'projects', projectId);
        const projectSnap = await getDoc(projectRef);
        
        if (projectSnap.exists()) {
          setProject({ id: projectSnap.id, ...projectSnap.data() });
        }

        const entriesQuery = query(
          collection(db, 'users', user.uid, 'projects', projectId, 'entries'),
          orderBy('createdAt', 'desc')
        );
        const entriesSnap = await getDocs(entriesQuery);
        setEntries(entriesSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error("Error fetching project details:", err);
      } finally {
        setLoading(false);
      }
    };
    
    fetchProjectData();
  }, [user, projectId]);

  const handleGetRecommendation = async () => {
    setCopilotLoading(true);
    setCopilotError('');
    try {
      const result = await request('/project-copilot', 'POST', {
        projectData: project,
        previousEntries: entries.slice(0, 5) // Send 5 most recent for context
      });
      setCopilotRecommendation(result.recommendation);
    } catch (error: any) {
      console.error(error);
      setCopilotError(error.message || 'Failed to get recommendation.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleGenerateSummary = async () => {
    setSummaryLoading(true);
    setSummaryError('');
    try {
      const result = await request('/project-summary', 'POST', {
        projectData: project,
        previousEntries: entries
      });
      setSummary(result.summary);
    } catch (error: any) {
      console.error(error);
      setSummaryError(error.message || 'Failed to generate summary.');
    } finally {
      setSummaryLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto space-y-12 animate-pulse pb-24">
        <div className="h-4 bg-white/5 backdrop-blur-sm rounded-lg w-48 mb-8 border border-white/5"></div>
        <div className="space-y-4 max-w-3xl border-b border-white/10 pb-10">
          <div className="h-12 bg-white/5 backdrop-blur-sm rounded-xl w-3/4 border border-white/5"></div>
          <div className="h-6 bg-white/5 backdrop-blur-sm rounded-lg w-full border border-white/5"></div>
          <div className="h-6 bg-white/5 backdrop-blur-sm rounded-lg w-5/6 border border-white/5"></div>
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
          <div className="xl:col-span-1 space-y-8">
            <div className="h-64 bg-white/[0.02] backdrop-blur-sm border border-white/5 rounded-2xl"></div>
            <div className="h-48 bg-white/[0.02] backdrop-blur-sm border border-white/5 rounded-2xl"></div>
          </div>
          <div className="xl:col-span-2 space-y-8">
            <div className="h-40 bg-white/[0.02] backdrop-blur-sm border border-white/5 rounded-2xl"></div>
            <div className="space-y-6 pt-8">
              <div className="h-32 bg-white/[0.02] backdrop-blur-sm border border-white/5 rounded-2xl"></div>
              <div className="h-32 bg-white/[0.02] backdrop-blur-sm border border-white/5 rounded-2xl"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!project) return <div className="text-neutral-400 font-mono text-sm">Error: Project context not found.</div>;

  return (
    <div className="max-w-6xl mx-auto space-y-12 pb-24 relative">
      {/* Structural Navigation */}
      <nav className="flex items-center text-xs font-mono text-indigo-300 uppercase tracking-widest relative z-10">
        <Link to="/projects" className="hover:text-white transition-colors">Projects</Link>
        <ChevronRight className="w-3 h-3 mx-3 text-neutral-600" />
        <span className="text-white bg-white/10 px-2 py-1 rounded border border-white/10">{project.name}</span>
      </nav>
      
      {/* Header - High Contrast Typography */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/10 pb-10 relative z-10">
        <div className="space-y-4 max-w-3xl">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-neutral-400">{project.name}</h1>
          <p className="text-lg text-neutral-400 leading-relaxed">{project.description || 'No description provided.'}</p>
        </div>
        <div className="flex items-center shrink-0 pb-1">
          <button 
            onClick={handleGenerateSummary}
            disabled={summaryLoading}
            className="flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:opacity-90 transition-all duration-300 shadow-[0_0_20px_rgba(79,70,229,0.3)] hover:shadow-[0_0_30px_rgba(79,70,229,0.5)] disabled:opacity-50 disabled:shadow-none"
          >
            <FileText className="w-4 h-4" />
            {summaryLoading ? 'Generating Analysis...' : 'AI Executive Summary'}
          </button>
        </div>
      </header>

      {/* Summary Error State */}
      {summaryError && (
        <section className="p-6 bg-red-950/20 border border-red-900/30 rounded-2xl animate-in fade-in slide-in-from-top-4 relative z-10 backdrop-blur-md">
          <h2 className="text-xs font-mono tracking-widest text-red-400 uppercase mb-3 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400" /> Analysis Failed
          </h2>
          <div className="text-red-300/80 text-sm font-mono">
            {summaryError}
          </div>
        </section>
      )}

      {/* Summary Result State */}
      {summary && (
        <section className="p-8 bg-indigo-950/10 border border-indigo-500/20 rounded-2xl animate-in fade-in slide-in-from-top-4 relative z-10 backdrop-blur-md shadow-[0_0_30px_rgba(79,70,229,0.1)]">
          <div className="flex items-center gap-3 mb-6 pb-4 border-b border-indigo-500/20">
            <Sparkles className="w-5 h-5 text-indigo-400" />
            <h2 className="text-xs font-mono tracking-widest uppercase text-indigo-300">Executive Summary</h2>
          </div>
          <div className="prose prose-invert prose-sm max-w-none text-indigo-100 leading-relaxed whitespace-pre-wrap">
            {summary}
          </div>
        </section>
      )}

      {/* Bento Layout Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 relative z-10">
        
        {/* Left Column: Metadata & Status */}
        <div className="xl:col-span-1 space-y-8">
          
          {/* Current State Box */}
          <div className="p-6 bg-white/[0.02] backdrop-blur-md border border-white/5 rounded-2xl shadow-[0_4px_30px_rgba(0,0,0,0.1)] relative overflow-hidden">
            <div className="absolute top-0 left-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-[50px] pointer-events-none" />
            <h3 className="text-xs font-mono uppercase tracking-widest text-neutral-400 mb-6 flex items-center gap-2 relative z-10">
              <Activity className="w-4 h-4 text-indigo-400" /> Current State
            </h3>
            <div className="space-y-6 relative z-10">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-neutral-500 mb-2 block font-semibold">Active Blocker</span>
                <p className="text-sm text-neutral-300 pl-3 border-l-2 border-amber-500/70 py-1 leading-relaxed bg-gradient-to-r from-amber-500/5 to-transparent">
                  {project.currentBlocker || 'No active blockers reported.'}
                </p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-widest text-neutral-500 mb-2 block font-semibold">Next Action</span>
                <p className="text-sm text-neutral-300 pl-3 border-l-2 border-emerald-500/70 py-1 leading-relaxed bg-gradient-to-r from-emerald-500/5 to-transparent">
                  {project.nextAction || 'Awaiting structural next steps.'}
                </p>
              </div>
            </div>
          </div>

          {/* Architecture / Tech Stack */}
          <div className="p-6 bg-white/[0.02] backdrop-blur-md border border-white/5 rounded-2xl shadow-[0_4px_30px_rgba(0,0,0,0.1)]">
            <h3 className="text-xs font-mono uppercase tracking-widest text-neutral-400 mb-6 flex items-center gap-2">
              <Terminal className="w-4 h-4 text-indigo-400" /> Architecture
            </h3>
            <div className="flex flex-wrap gap-2">
              {project.technologies && project.technologies.length > 0 ? (
                project.technologies.map((t: string) => (
                  <span key={t} className="px-2.5 py-1 bg-white/5 border border-white/10 rounded-md text-[11px] font-mono text-neutral-300">
                    {t}
                  </span>
                ))
              ) : (
                <span className="text-xs font-mono text-neutral-600">No architecture defined.</span>
              )}
            </div>
          </div>

        </div>

        {/* Right Column: AI Terminal & History */}
        <div className="xl:col-span-2 space-y-12">
          
          {/* AI Copilot Assistant */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="bg-white/[0.02] backdrop-blur-xl border border-indigo-500/20 rounded-3xl overflow-hidden flex flex-col shadow-[0_8px_40px_rgba(79,70,229,0.12)] relative"
          >
            {/* Ambient Background Glow */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-[80px] pointer-events-none" />
            
            <div className="flex items-center justify-between px-6 py-5 border-b border-white/5 bg-white/[0.01] relative z-10">
              <div className="flex items-center gap-4">
                <div className="p-2.5 bg-indigo-500/20 rounded-xl border border-indigo-500/30 shadow-[0_0_15px_rgba(79,70,229,0.2)]">
                  <Bot className="w-5 h-5 text-indigo-300" />
                </div>
                <div>
                  <h3 className="font-semibold text-neutral-100 text-lg">AI Project Copilot</h3>
                  <p className="text-[10px] text-indigo-400 font-bold tracking-widest uppercase">Your Intelligent Companion</p>
                </div>
              </div>
              <button 
                onClick={handleGetRecommendation}
                disabled={copilotLoading}
                className="text-sm font-medium bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-5 py-2.5 rounded-xl hover:shadow-[0_0_20px_rgba(79,70,229,0.4)] transition-all duration-300 disabled:opacity-50 disabled:shadow-none flex items-center gap-2 group"
              >
                {copilotLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 group-hover:scale-110 transition-transform" />
                )}
                {copilotLoading ? 'Analyzing...' : copilotRecommendation ? 'Ask Again' : 'Get AI Advice'}
              </button>
            </div>
            <div className="p-8 min-h-[180px] relative z-10 flex flex-col justify-center">
              <AnimatePresence mode="wait">
                {copilotError ? (
                  <motion.div 
                    key="error"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="flex items-start gap-4 p-5 bg-red-500/10 border border-red-500/20 rounded-2xl"
                  >
                    <AlertCircle className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
                    <div className="text-red-200 leading-relaxed text-sm">
                      <p className="font-semibold mb-1">Oops! Something went wrong.</p>
                      {copilotError}
                    </div>
                  </motion.div>
                ) : copilotLoading ? (
                  <motion.div 
                    key="loading"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col items-center justify-center space-y-4 py-6"
                  >
                    <div className="relative w-12 h-12 flex items-center justify-center">
                      <div className="absolute inset-0 border-2 border-indigo-500/20 rounded-full animate-ping" />
                      <div className="absolute inset-0 border-2 border-indigo-500/40 rounded-full animate-spin border-t-indigo-400" />
                      <Bot className="w-5 h-5 text-indigo-400 relative z-10 animate-pulse" />
                    </div>
                    <p className="text-indigo-300 text-sm font-medium animate-pulse">Reading project memory...</p>
                  </motion.div>
                ) : copilotRecommendation ? (
                  <motion.div 
                    key="result"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ type: "spring", stiffness: 200, damping: 20 }}
                    className="flex gap-5"
                  >
                    <div className="shrink-0 pt-1">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500/20 to-violet-500/20 border border-indigo-500/30 flex items-center justify-center shadow-[0_0_15px_rgba(79,70,229,0.15)]">
                        <Sparkles className="w-5 h-5 text-indigo-300" />
                      </div>
                    </div>
                    <div className="bg-indigo-950/20 border border-indigo-500/10 p-5 rounded-2xl rounded-tl-sm shadow-lg backdrop-blur-sm">
                      <p className="text-indigo-100/90 leading-relaxed text-sm whitespace-pre-wrap">
                        {copilotRecommendation}
                      </p>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div 
                    key="empty"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="flex flex-col items-center justify-center text-center py-6 space-y-4"
                  >
                    <div className="w-16 h-16 rounded-full bg-white/[0.03] border border-white/5 flex items-center justify-center mb-2">
                      <Bot className="w-8 h-8 text-neutral-500" />
                    </div>
                    <p className="text-neutral-300 text-lg font-medium">How can I help you today?</p>
                    <p className="text-neutral-500 text-sm max-w-sm leading-relaxed">
                      I can review your project's recent history, analyze blockers, and suggest the smartest next steps for your development.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>

          {/* Activity Log / Memory */}
          <div className="pt-2">
            <h3 className="text-xs font-mono uppercase tracking-widest text-neutral-400 mb-8 flex items-center gap-2">
              <GitCommit className="w-4 h-4 text-indigo-400" /> Activity Log
            </h3>
            
            <div className="space-y-8 border-l border-white/10 ml-2 relative">
              {entries.length === 0 ? (
                <div className="pl-8 text-sm font-mono text-neutral-600">No historical data available.</div>
              ) : (
                entries.map((entry, idx) => (
                  <motion.div 
                    key={entry.id} 
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.4, delay: idx * 0.1 }}
                    className="relative pl-8 group"
                  >
                    {/* Timeline Dot */}
                    <div className="absolute w-3 h-3 bg-[#030014] border-2 border-indigo-500/50 rounded-full -left-[6px] top-1 group-hover:border-indigo-400 group-hover:shadow-[0_0_10px_rgba(79,70,229,0.5)] transition-all duration-300"></div>
                    
                    {/* Date */}
                    <div className="mb-3 flex items-center gap-3">
                      <span className="text-[11px] font-mono tracking-wider text-indigo-300/70">
                        {entry.createdAt ? new Date(entry.createdAt.toDate()).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        }) : 'Just now'}
                      </span>
                    </div>
                    
                    {/* Content Box */}
                    <div className="bg-white/[0.02] backdrop-blur-md border border-white/5 rounded-2xl p-6 space-y-4 hover:border-white/10 hover:bg-white/[0.04] transition-all duration-300 shadow-[0_4px_20px_rgba(0,0,0,0.1)]">
                      {entry.structuredData ? (
                        <div className="space-y-3">
                          {entry.structuredData.completed && (
                            <div className="flex items-start gap-3">
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5 drop-shadow-[0_0_5px_rgba(52,211,153,0.5)]" />
                              <p className="text-sm text-neutral-200 leading-relaxed">{entry.structuredData.completed}</p>
                            </div>
                          )}
                          {entry.structuredData.learned && (
                            <div className="flex items-start gap-3">
                              <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5 drop-shadow-[0_0_5px_rgba(129,140,248,0.5)]" />
                              <p className="text-sm text-neutral-300 leading-relaxed">{entry.structuredData.learned}</p>
                            </div>
                          )}
                          {entry.structuredData.blocker && (
                            <div className="flex items-start gap-3">
                              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 drop-shadow-[0_0_5px_rgba(251,191,36,0.5)]" />
                              <p className="text-sm text-neutral-300 leading-relaxed">{entry.structuredData.blocker}</p>
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-sm text-neutral-300 leading-relaxed">{entry.rawText}</p>
                      )}
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
