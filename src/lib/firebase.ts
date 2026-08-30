import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";

// Initialize Firebase lazily
let app: any = null;
let auth: any = null;
let db: any = null;
const provider = new GoogleAuthProvider();

export const initFirebase = async () => {
    if (app) return { app, auth, db, provider };
    
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app, 'ai-studio-cbb67464-1767-4b12-af1c-4afe7d81f8cd');
    
    return { app, auth, db, provider };
};

export { provider };
