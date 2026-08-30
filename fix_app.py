import sys

with open("src/App.tsx", "r") as f:
    content = f.read()

target = """  useEffect(() => {
    if (!user) return;
    
    let unsubscribe: () => void;
    
    const loadChats = async () => {
      const { db } = await initFirebase();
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
      });
    };
    
    loadChats();
    
    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [user]);"""

replacement = """  useEffect(() => {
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
  }, [user]);"""

if target in content:
    content = content.replace(target, replacement)
    with open("src/App.tsx", "w") as f:
        f.write(content)
    print("Replaced successfully")
else:
    print("Target not found")
