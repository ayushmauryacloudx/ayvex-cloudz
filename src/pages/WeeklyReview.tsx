import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { collection, query, getDocs, orderBy, limit, where } from 'firebase/firestore';
import { initFirebase } from '../lib/firebase';
import { useApi } from '../lib/api';
import { CalendarDays, Sparkles, Clock } from 'lucide-react';

export default function WeeklyReview() {
  const { user } = useAuth();
  const { request } = useApi();
  
  const [review, setReview] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const generateReview = async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    
    try {
      const { db } = await initFirebase();
      
      // We would ideally query entries across all projects from the last 7 days.
      // For this implementation, we will fetch the most recent entries across projects.
      // A collection group query would be better for production.
      const q = query(
        collection(db, 'users', user.uid, 'projects')
        // In a full implementation, you'd iterate projects or use collectionGroup('entries')
      );
      const projectsSnap = await getDocs(q);
      
      let allEntries: any[] = [];
      
      for (const p of projectsSnap.docs) {
        const eq = query(
          collection(db, 'users', user.uid, 'projects', p.id, 'entries'),
          orderBy('createdAt', 'desc'),
          limit(5)
        );
        const eSnap = await getDocs(eq);
        allEntries = [...allEntries, ...eSnap.docs.map(d => d.data())];
      }

      if (allEntries.length === 0) {
        setError("Not enough journal entries to generate a review.");
        setLoading(false);
        return;
      }

      const result = await request('/weekly-review', 'POST', {
        entries: allEntries.slice(0, 10) // Limit context size
      });
      
      setReview(result);
    } catch (err: any) {
      setError(err.message || "Failed to generate review");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Weekly Technical Review</h1>
          <p className="text-neutral-400 mt-2">AI-generated summary of your recent progress across all projects.</p>
        </div>
        <button
          onClick={generateReview}
          disabled={loading}
          className="flex items-center gap-2 bg-neutral-100 text-neutral-950 px-5 py-2.5 rounded-md font-medium text-sm hover:bg-neutral-200 disabled:opacity-50 transition-colors"
        >
          {loading ? <Clock className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {loading ? 'Generating...' : 'Generate Review'}
        </button>
      </header>

      {error && <div className="p-4 bg-red-950/50 border border-red-900 text-red-200 rounded-md text-sm">{error}</div>}

      {!review && !loading && !error && (
        <div className="p-12 border border-neutral-900 border-dashed rounded-xl flex flex-col items-center justify-center text-neutral-500 space-y-4">
          <CalendarDays className="w-12 h-12 text-neutral-800" />
          <p>Generate a review to see what you've accomplished this week.</p>
        </div>
      )}

      {review && (
        <div className="bg-neutral-950 border border-neutral-900 rounded-xl p-8 space-y-10 animate-in fade-in slide-in-from-bottom-4">
          <div className="space-y-4">
            <h2 className="text-lg font-medium text-emerald-400 border-b border-neutral-900 pb-2">What I Built</h2>
            <p className="text-neutral-300 leading-relaxed text-sm">{review.built}</p>
          </div>
          
          <div className="space-y-4">
            <h2 className="text-lg font-medium text-blue-400 border-b border-neutral-900 pb-2">What I Learned</h2>
            <p className="text-neutral-300 leading-relaxed text-sm">{review.learned}</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h2 className="text-sm font-medium text-amber-400 uppercase tracking-wider">Problems Faced</h2>
              <p className="text-neutral-300 leading-relaxed text-sm">{review.problems}</p>
            </div>
            <div className="space-y-4">
              <h2 className="text-sm font-medium text-purple-400 uppercase tracking-wider">Next Week Focus</h2>
              <p className="text-neutral-300 leading-relaxed text-sm">{review.nextFocus}</p>
            </div>
          </div>

          <div className="pt-6 border-t border-neutral-900 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <h3 className="text-[10px] uppercase tracking-wider text-neutral-500 mb-3">Technologies</h3>
              <div className="flex flex-wrap gap-2">
                {review.technologies?.map((t: string) => (
                  <span key={t} className="px-2 py-1 bg-neutral-900 rounded text-xs text-neutral-400">{t}</span>
                ))}
              </div>
            </div>
            <div>
              <h3 className="text-[10px] uppercase tracking-wider text-neutral-500 mb-3">Skills Practiced</h3>
              <div className="flex flex-wrap gap-2">
                {review.skills?.map((s: string) => (
                  <span key={s} className="px-2 py-1 bg-neutral-900 rounded text-xs text-neutral-400">{s}</span>
                ))}
              </div>
            </div>
            <div>
              <h3 className="text-[10px] uppercase tracking-wider text-neutral-500 mb-3">Active Projects</h3>
              <div className="flex flex-wrap gap-2">
                {review.projects?.map((p: string) => (
                  <span key={p} className="px-2 py-1 bg-neutral-900 rounded text-xs text-neutral-400">{p}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
