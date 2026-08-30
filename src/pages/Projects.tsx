import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { collection, query, getDocs, addDoc, serverTimestamp, orderBy } from 'firebase/firestore';
import { initFirebase } from '../lib/firebase';
import { Link, useNavigate } from 'react-router';
import { Plus, Folder } from 'lucide-react';

export default function Projects() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');

  const fetchProjects = async () => {
    if (!user) return;
    try {
      const { db } = await initFirebase();
      const q = query(
        collection(db, 'users', user.uid, 'projects'),
        orderBy('createdAt', 'desc')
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

  useEffect(() => {
    fetchProjects();
  }, [user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newProjectName.trim()) return;
    
    setIsCreating(true);
    try {
      const { db } = await initFirebase();
      const docRef = await addDoc(collection(db, 'users', user.uid, 'projects'), {
        name: newProjectName.trim(),
        description: newProjectDesc.trim(),
        technologies: [],
        entriesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      navigate(`/projects/${docRef.id}`);
    } catch (error) {
      console.error("Error creating project:", error);
      setIsCreating(false);
    }
  };

  if (loading) return <div className="text-neutral-400">Loading projects...</div>;

  return (
    <div className="space-y-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Projects</h1>
          <p className="text-neutral-400 mt-2">Manage your technical repositories and experiments.</p>
        </div>
      </header>

      <div className="bg-neutral-950 border border-neutral-900 rounded-xl p-6">
        <h2 className="text-lg font-medium mb-4 flex items-center gap-2">
          <Plus className="w-4 h-4 text-neutral-400" /> 
          New Project
        </h2>
        <form onSubmit={handleCreate} className="flex gap-4 items-start max-w-2xl">
          <div className="flex-1 space-y-3">
            <input 
              type="text" 
              placeholder="Project Name (e.g., TrackShift)" 
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-700 text-neutral-100 placeholder:text-neutral-600"
              required
            />
            <input 
              type="text" 
              placeholder="Short Description" 
              value={newProjectDesc}
              onChange={(e) => setNewProjectDesc(e.target.value)}
              className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-700 text-neutral-100 placeholder:text-neutral-600"
            />
          </div>
          <button 
            type="submit" 
            disabled={isCreating || !newProjectName.trim()}
            className="bg-neutral-100 text-neutral-950 px-5 py-2.5 rounded-md font-medium text-sm hover:bg-neutral-200 disabled:opacity-50 transition-colors whitespace-nowrap h-[42px]"
          >
            {isCreating ? 'Creating...' : 'Create Project'}
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {projects.map(project => (
          <Link 
            key={project.id} 
            to={`/projects/${project.id}`}
            className="group flex flex-col p-5 rounded-xl border border-neutral-900 bg-neutral-950 hover:border-neutral-700 transition-all duration-200"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 bg-neutral-900 rounded-md">
                <Folder className="w-4 h-4 text-neutral-400 group-hover:text-neutral-200 transition-colors" />
              </div>
              <h3 className="font-semibold text-lg text-neutral-100">{project.name}</h3>
            </div>
            <p className="text-neutral-500 text-sm mb-4 line-clamp-2 flex-1">{project.description || 'No description'}</p>
            
            <div className="flex items-center justify-between pt-4 border-t border-neutral-900/50 text-xs text-neutral-500">
              <span>{project.entriesCount || 0} entries</span>
              {project.updatedAt && (
                <span>Updated {new Date(project.updatedAt?.toDate()).toLocaleDateString()}</span>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
