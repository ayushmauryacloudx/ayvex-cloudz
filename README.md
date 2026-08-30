# AYVEX - AI Development Copilot

A full-stack intelligent chat assistant and journaling application built with React, Vite, Express, and Google Cloud capabilities.

## Application Architecture & Data Flow

```mermaid
graph TD
    Client[React Frontend] -->|Authentication| Firebase(Firebase Auth)
    Client -->|Direct Read/Write| Firestore[(Cloud Firestore)]
    Client -->|API Requests| Backend[Express Backend server.ts]
    
    Backend -->|Fetch Credentials| SecretManager[(Google Secret Manager)]
    Backend -->|AI Prompts & History| Gemini{Google Gemini API}
    
    Firestore -.->|Strict Security Rules| Client
    Gemini -.->|Summaries & Chat| Backend
    Backend -.->|JSON Responses| Client
```

## Complete Project Guide & Repository Structure

This repository is structured as a full-stack monolith where a Node/Express backend serves both the API and the compiled React frontend.

- **`server.ts`**: The core Express backend. It handles secure API routes (like `/api/chat` and `/api/project-summary`), securely retrieves the Gemini API key, and mounts Vite as middleware in development.
- **`src/App.tsx`**: The main React application shell. Manages authentication state, sidebar navigation, and chat history routing.
- **`src/pages/ChatWindow.tsx`**: The primary conversational interface. Handles real-time messaging, the "Extract Insights" feature, and Firestore document synchronization.
- **`src/lib/firebase.ts`**: Client-side Firebase configuration and initialization.
- **`firestore.rules`**: Production-ready security rules ensuring user data is entirely isolated.
- **`package.json`**: Defines the unified full-stack scripts (`dev`, `build`, `start`).

---

## Local Development & Testing

To test the application locally on your machine before deploying to Google Cloud, follow these steps:

1. **Clone the repository** and navigate into the project folder.
2. **Install dependencies**:
   ```bash
   npm install
   ```
3. **Set up local environment variables**:
   Create a `.env` file in the root directory. For local development, the backend will seamlessly fall back to using this local variable instead of Secret Manager:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
4. **Start the unified development server**:
   ```bash
   npm run dev
   ```
   *Note: This script uses `tsx` to run the backend and Vite middleware simultaneously on port `3000`.*
5. **Open your browser**: Navigate to `http://localhost:3000`.

---

## 1. Environment & Prerequisites (Production)

Ensure you have the following installed:
- [Node.js](https://nodejs.org/en/) (v18+)
- [Google Cloud CLI (`gcloud`)](https://cloud.google.com/sdk/docs/install)
- [Firebase CLI](https://firebase.google.com/docs/cli)

Enable the necessary Google Cloud APIs for your project:
```bash
gcloud services enable run.googleapis.com
gcloud services enable secretmanager.googleapis.com
gcloud services enable firestore.googleapis.com
```

---

## 2. Secret Management Setup

Do NOT hardcode your `GEMINI_API_KEY`. Create a Secret Manager secret and grant your runtime service account access:

```bash
# Create and populate the secret
gcloud secrets create GEMINI_API_KEY --replication-policy="automatic"
echo -n "YOUR_API_KEY" | gcloud secrets versions add GEMINI_API_KEY --data-file=-

# Grant the default Cloud Run service account access to read the secret
# Replace YOUR_PROJECT_NUMBER with your actual Google Cloud Project Number
gcloud secrets add-iam-policy-binding GEMINI_API_KEY \
  --member="serviceAccount:YOUR_PROJECT_NUMBER-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

---

## 3. Database Security Configuration

Your Cloud Firestore must be configured to deny unauthorized access. We use strict owner-bound rules for user data isolation.

1. Initialize Firestore in your project using `firebase init firestore`.
2. Apply the following `firestore.rules`:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
      
      match /chats/{chatId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
        
        match /messages/{messageId} {
          allow read, write: if request.auth != null && request.auth.uid == userId;
        }
      }
      
      match /interactions/{interactionId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
}
```

3. Deploy the rules:
```bash
firebase deploy --only firestore:rules
```

---

## 4. Cloud Run Deployment Flow

Build and deploy the service using Google Cloud Run:

```bash
# Build the application locally (optional, Cloud Build can also do this)
npm install
npm run build

# Deploy to Cloud Run
# Replace <SERVICE_NAME> with your preferred service name (e.g., ayvex-app)
gcloud run deploy <SERVICE_NAME> \
  --source . \
  --region=us-central1 \
  --allow-unauthenticated \
  --set-secrets="GEMINI_API_KEY=GEMINI_API_KEY:latest"
```

---

## 5. Required Campaign Labeling

To register the service for automated challenge verification, apply the mandatory resource label:

```bash
# Replace <SERVICE_NAME> and <REGION> with the values used in the deployment step
gcloud run services update <SERVICE_NAME> \
  --update-labels=dev-tutorial=cloud-run-ai-challenge \
  --region=<REGION>
```
