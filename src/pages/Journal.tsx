import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { collection, query, getDocs, addDoc, serverTimestamp, doc, updateDoc, increment } from 'firebase/firestore';
import { initFirebase } from '../lib/firebase';
import { useApi } from '../lib/api';
import { Sparkles, Save, BookOpen } from 'lucide-react';

export default function Journal() {
  const { user } = useAuth();
  const { request } = useApi();
  
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [entryText, setEntryText] = useState('');
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [extractedData, setExtractedData] = useState<any>(null);

  useEffect(() => {
    if (!user) return;
    const fetchProjects = async () => {
      try {
        const { db } = await initFirebase();
        const q = query(collection(db, 'users', user.uid, 'projects'));
        const snapshot = await getDocs(q);
        setProjects(snapshot.docs.map(d => ({ id: d.id, name: d.data().name })));
      } catch (err) {
        console.error("Error fetching projects", err);
      }
    };
    fetchProjects();
  }, [user]);

  const handleProcess = async () => {
    if (!entryText.trim() || !selectedProjectId) {
      setError("Please write an entry and select a project.");
      return;
    }
    
    setIsProcessing(true);
    setError('');
    setSuccess('');
    setExtractedData(null);

    const project = projects.find(p => p.id === selectedProjectId);

    try {
      const result = await request('/extract-journal', 'POST', {
        text: entryText,
        projectName: project?.name
      });
      setExtractedData(result);
    } catch (err: any) {
      setError(err.message || "Failed to extract data using Copilot");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSave = async () => {
    if (!user || !selectedProjectId || !extractedData) return;
    
    setIsProcessing(true);
    try {
      const { db } = await initFirebase();
      
      // Save entry
      await addDoc(collection(db, 'users', user.uid, 'projects', selectedProjectId, 'entries'), {
        rawText: entryText,
        structuredData: extractedData,
        createdAt: serverTimestamp()
      });

      // Update project aggregate data
      const projectRef = doc(db, 'users', user.uid, 'projects', selectedProjectId);
      await updateDoc(projectRef, {
        entriesCount: increment(1),
        currentBlocker: extractedData.blocker || null,
        nextAction: extractedData.nextAction || null,
        updatedAt: serverTimestamp()
      });

      // TODO: Update skills collection based on extractedData.skills

      setSuccess("Entry saved and project memory updated successfully.");
      setEntryText('');
      setExtractedData(null);
    } catch (err: any) {
      setError(err.message || "Failed to save entry");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Journal</h1>
        <p className="text-neutral-400 mt-2">Log your technical progress and let the Copilot structure your memory.</p>
      </header>

      <div className="space-y-6">
        {error && <div className="p-4 bg-red-950/50 border border-red-900 text-red-200 rounded-md text-sm">{error}</div>}
        {success && <div className="p-4 bg-emerald-950/50 border border-emerald-900 text-emerald-200 rounded-md text-sm">{success}</div>}

        <div className="bg-neutral-950 border border-neutral-900 rounded-xl overflow-hidden focus-within:border-neutral-700 transition-colors">
          <div className="p-4 border-b border-neutral-900 flex items-center justify-between bg-neutral-900/20">
            <div className="flex items-center gap-3">
              <BookOpen className="w-5 h-5 text-neutral-500" />
              <select 
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="bg-transparent text-sm font-medium focus:outline-none text-neutral-200"
              >
                <option value="" disabled className="bg-neutral-900">Select Project Context</option>
                {projects.map(p => (
                  <option key={p.id} value={p.id} className="bg-neutral-900">{p.name}</option>
                ))}
              </select>
            </div>
            
            <button
              onClick={handleProcess}
              disabled={isProcessing || !entryText.trim() || !selectedProjectId}
              className="flex items-center gap-2 text-sm font-medium bg-neutral-100 text-neutral-950 px-4 py-2 rounded-md hover:bg-neutral-200 disabled:opacity-50 transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              {isProcessing && !extractedData ? 'Extracting...' : 'Extract Context'}
            </button>
          </div>
          <textarea
            value={entryText}
            onChange={(e) => setEntryText(e.target.value)}
            placeholder="What did you work on today? e.g., 'Today I cleaned F1 telemetry data using Pandas and tested a Random Forest model. The accuracy improved, but some laps have missing telemetry values.'"
            className="w-full h-64 bg-transparent p-6 text-neutral-200 placeholder:text-neutral-600 focus:outline-none resize-none leading-relaxed"
          />
        </div>

        {extractedData && (
          <div className="border border-neutral-900 rounded-xl p-6 bg-neutral-950 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h3 className="font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              Extracted Project Memory
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <h4 className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 mb-2">Completed</h4>
                  <p className="text-sm text-neutral-300 bg-neutral-900/50 p-3 rounded-md border border-neutral-800/50">{extractedData.completed || 'N/A'}</p>
                </div>
                <div>
                  <h4 className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 mb-2">Learned</h4>
                  <p className="text-sm text-neutral-300 bg-neutral-900/50 p-3 rounded-md border border-neutral-800/50">{extractedData.learned || 'N/A'}</p>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <h4 className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 mb-2">Blocker</h4>
                  <p className="text-sm text-amber-200/80 bg-amber-950/20 p-3 rounded-md border border-amber-900/30">{extractedData.blocker || 'None'}</p>
                </div>
                <div>
                  <h4 className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 mb-2">Next Action</h4>
                  <p className="text-sm text-neutral-300 bg-neutral-900/50 p-3 rounded-md border border-neutral-800/50">{extractedData.nextAction || 'N/A'}</p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-900">
              <h4 className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 mb-3">Technologies & Skills</h4>
              <div className="flex flex-wrap gap-2">
                {(extractedData.technologies || []).map((t: string) => (
                  <span key={t} className="px-2.5 py-1 bg-neutral-900 border border-neutral-800 rounded-md text-xs text-neutral-300">{t}</span>
                ))}
                {(extractedData.skills || []).map((s: string) => (
                  <span key={s} className="px-2.5 py-1 bg-neutral-800 text-neutral-200 rounded-md text-xs">{s}</span>
                ))}
              </div>
            </div>

            {extractedData.portfolioAchievement && (
              <div className="p-4 bg-emerald-950/20 border border-emerald-900/30 rounded-lg">
                <h4 className="text-[10px] font-semibold uppercase tracking-wider text-emerald-500/80 mb-2">Potential Portfolio Milestone</h4>
                <p className="text-sm text-emerald-200/90">{extractedData.portfolioAchievement}</p>
              </div>
            )}

            <div className="flex justify-end pt-4">
              <button
                onClick={handleSave}
                disabled={isProcessing}
                className="flex items-center gap-2 bg-emerald-600 text-white px-6 py-2.5 rounded-md font-medium text-sm hover:bg-emerald-500 disabled:opacity-50 transition-colors"
              >
                <Save className="w-4 h-4" />
                Commit to Memory
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
