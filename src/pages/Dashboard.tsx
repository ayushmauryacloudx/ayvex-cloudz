import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { collection, query, getDocs, orderBy, limit } from 'firebase/firestore';
import { initFirebase } from '../lib/firebase';
import { Link } from 'react-router';
import { ArrowRight, Terminal, Sparkles, FolderPlus, Activity, AlertCircle } from 'lucide-react';

export default function Dashboard() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetchProjects = async () => {
      try {
        const { db } = await initFirebase();
        const q = query(
          collection(db, 'users', user.uid, 'projects'),
          orderBy('updatedAt', 'desc'),
          limit(3)
        );
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setProjects(data);
      } catch (error) {
        console.error("Error fetching projects:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchProjects();
  }, [user]);

  if (loading) {
    return (
      <div className="space-y-12 animate-pulse">
        <header className="space-y-4">
          <div className="h-10 bg-white/5 rounded-lg w-1/4 backdrop-blur-sm border border-white/5"></div>
          <div className="h-5 bg-white/5 rounded-lg w-1/2 backdrop-blur-sm border border-white/5"></div>
        </header>
        <section className="space-y-6">
          <div className="h-7 bg-white/5 rounded-lg w-1/6 backdrop-blur-sm border border-white/5"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="p-6 rounded-2xl border border-white/5 bg-white/[0.02] backdrop-blur-md space-y-4 shadow-[0_4px_30px_rgba(0,0,0,0.1)]">
                <div className="h-6 bg-white/10 rounded w-3/4"></div>
                <div className="h-4 bg-white/5 rounded w-full"></div>
                <div className="h-4 bg-white/5 rounded w-2/3"></div>
                <div className="pt-4 space-y-2">
                  <div className="h-10 bg-white/5 rounded-lg w-full"></div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-12 pb-10">
      <header className="space-y-3">
        <h1 className="text-4xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-neutral-400">Overview</h1>
        <p className="text-neutral-400 text-lg">Welcome back, <span className="text-indigo-300 font-medium">{user?.displayName || 'Developer'}</span>. Here is your active project context.</p>
      </header>

      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-medium tracking-tight flex items-center gap-2 text-neutral-200">
            <Terminal className="w-5 h-5 text-indigo-400" />
            Active Projects
          </h2>
          <Link to="/projects" className="text-sm text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition-colors font-medium">
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.length === 0 ? (
            <div className="col-span-full p-12 border border-white/10 border-dashed rounded-2xl flex flex-col items-center justify-center text-neutral-500 space-y-5 bg-white/[0.02] backdrop-blur-sm">
              <div className="p-4 bg-indigo-500/10 rounded-full border border-indigo-500/20 shadow-[0_0_15px_rgba(79,70,229,0.15)]">
                <FolderPlus className="w-8 h-8 text-indigo-400" />
              </div>
              <div className="text-center space-y-2">
                <p className="font-medium text-neutral-300 text-lg">No active projects found</p>
                <p className="text-sm text-neutral-500 max-w-sm">Create a project to start logging journal entries and receive AI-powered recommendations.</p>
              </div>
              <Link to="/projects" className="text-sm font-medium text-white bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 rounded-xl hover:shadow-[0_0_20px_rgba(79,70,229,0.4)] transition-all duration-300 mt-2">
                Create your first project
              </Link>
            </div>
          ) : (
            projects.map(project => (
              <Link 
                key={project.id} 
                to={`/projects/${project.id}`}
                className="group block p-6 rounded-2xl border border-white/5 bg-white/[0.02] backdrop-blur-md hover:border-indigo-500/30 hover:bg-white/[0.04] transition-all duration-300 shadow-[0_4px_20px_rgba(0,0,0,0.2)] hover:shadow-[0_4px_30px_rgba(79,70,229,0.15)] relative overflow-hidden"
              >
                {/* Hover gradient effect inside card */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-[50px] opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
                
                <div className="space-y-5 relative z-10">
                  <div>
                    <h3 className="font-semibold text-lg text-neutral-200 group-hover:text-white transition-colors">{project.name}</h3>
                    <p className="text-neutral-500 text-sm mt-1.5 line-clamp-2 leading-relaxed">{project.description || 'No description provided.'}</p>
                  </div>
                  
                  {project.technologies && project.technologies.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {project.technologies.slice(0, 3).map((tech: string) => (
                        <span key={tech} className="text-[11px] font-mono tracking-wide px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-neutral-400">
                          {tech}
                        </span>
                      ))}
                      {project.technologies.length > 3 && (
                        <span className="text-[11px] font-mono tracking-wide px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-neutral-500">
                          +{project.technologies.length - 3}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="pt-5 border-t border-white/5 space-y-4">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-indigo-400 mb-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      AI Insights
                    </div>
                    
                    <div className="flex gap-3 items-start">
                      <AlertCircle className="w-4 h-4 text-amber-500/70 shrink-0 mt-0.5" />
                      <div className="flex flex-col">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-600 mb-0.5">Current Blocker</span>
                        <span className="text-sm text-neutral-300 line-clamp-1">{project.currentBlocker || 'None'}</span>
                      </div>
                    </div>
                    
                    <div className="flex gap-3 items-start">
                      <Activity className="w-4 h-4 text-emerald-500/70 shrink-0 mt-0.5" />
                      <div className="flex flex-col">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-600 mb-0.5">Recommended Next</span>
                        <span className="text-sm text-neutral-300 line-clamp-1">{project.nextAction || 'Continue development'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
