# VeriTrustAI
### Pre-Publication Media Verification & Trust Assessment

VeriTrustAI is a media verification platform designed to help organizations assess digital images before publishing them. It combines file integrity checks, metadata and provenance analysis, AI-generated content risk signals, and rights-compliance checks into a unified assessment.

The platform produces one of three decisions:

- **GO** – No significant risk was identified by the available checks.
- **FLAG** – Further human review is recommended.
- **BLOCK** – A configured restriction or high-risk condition prevents approval.

> **Note:** VeriTrustAI is a decision-support prototype. Its AI detection and rights-compliance results are indicative signals, not definitive proof of AI generation, copyright infringement, ownership, or legal clearance.

---

## 1. Problem Statement

Digital media is increasingly reused, edited, and generated using AI. Before publishing an image, organizations may need to understand:

- Whether the file has available provenance information.
- Whether the image shows signals associated with AI generation or manipulation.
- Whether the image matches a registered or restricted asset.
- Whether it raises configured brand or policy concerns.
- Whether the available evidence supports publication or requires review.

These checks are often fragmented across different tools. VeriTrustAI brings them together into a single assessment workflow.

## 2. Key Features

### Image Upload and Asset Management
- Upload image files through the frontend.
- Store asset information in PostgreSQL.
- Maintain asset records and verification history.
- Generate a SHA-256 hash for file integrity tracking.

### AI Provenance Analysis
- Analyze available image metadata.
- Check for C2PA provenance signals.
- Use an image classifier to estimate AI-generation likelihood.
- Generate forensic analysis outputs, including an Error Level Analysis (ELA) heatmap where supported.

### Rights Compliance
- Compare uploaded images against a sample rights registry.
- Identify potential matches and restricted assets.
- Apply configured compliance policies.
- Return review and risk indicators.

### Unified Verification
- Combine integrity, provenance, and rights-analysis results.
- Produce a GO, FLAG, or BLOCK decision.
- Return supporting evidence and analysis details.

### Evidence and History
- Display verification results.
- Show asset identifiers and SHA-256 hashes.
- Present analysis outcomes from connected services.

---

## 3. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite |
| Styling | Tailwind CSS |
| Backend API | Node.js, Express |
| Database | PostgreSQL |
| ORM | Prisma |
| AI Provenance Service | Python, FastAPI |
| Rights Compliance Service | Python, FastAPI |
| File Upload | Multer |
| Image Analysis | AI image classifier, metadata checks, ELA |
| API Communication | HTTP, REST |

---

## 4. System Architecture

The project uses a modular architecture with four main services.

```text
                 USER
                   |
                   v
          REACT FRONTEND
             Port 5173
                   |
                   v
          NODE.JS BACKEND
             Port 5000
             /       \
            /         \
           v           v
   AI PROVENANCE    RIGHTS COMPLIANCE
      SERVICE          SERVICE
     Port 8001        Port 8002
           \           /
            \         /
             v       v
         VERIFICATION
           ENGINE
               |
               v
          POSTGRESQL
          DATABASE
```

### Verification Workflow

1. The user uploads an image through the frontend.
2. The backend receives the image and creates an asset record.
3. The backend calculates the SHA-256 hash.
4. The provenance service analyzes available metadata, C2PA signals, and AI-generation likelihood.
5. The rights service checks the image against its sample registry and policies.
6. The backend combines the available results.
7. The asset status is updated in the database.
8. The frontend displays the decision and supporting evidence.

---

## 5. Project Structure

```text
VeriTrust-AI/
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── controllers/
│   ├── routes/
│   ├── prisma/
│   ├── uploads/
│   ├── server.js
│   ├── prismaClient.js
│   ├── prisma.config.ts
│   ├── package.json
│   └── .env
│
├── ai-provenance/
│   ├── app/
│   ├── requirements.txt
│   └── ...
│
├── rights-compliance-service/
│   ├── app/
│   ├── requirements.txt
│   └── ...
│
├── .gitignore
└── README.md
```

*Note: Individual service subfolders may vary as their implementations evolve.*

---

## 6. Installation and Setup

### Prerequisites

Install the following:

- Node.js and npm
- Python 3
- PostgreSQL
- Git
- VS Code (recommended)

### Step 1: Clone the Repository

```bash
git clone https://github.com/Ar-chi-03/VeriTrust-AI.git
cd VeriTrust-AI
```

### Step 2: Set Up the Backend

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend` directory and configure your PostgreSQL connection:

```env
DATABASE_URL="postgresql://USERNAME:PASSWORD@localhost:5432/veritrust_db"
```

Replace the placeholders with your local PostgreSQL credentials.

Run the Prisma database setup commands appropriate to the project configuration:

```bash
npx prisma migrate dev
npx prisma generate
```

Start the backend:

```bash
npm run dev
```

Backend URL:

`http://localhost:5000`

Health endpoint:

`http://localhost:5000/api/health`

### Step 3: Set Up the AI Provenance Service

Open a separate terminal:

```bash
cd ai-provenance
python -m venv .venv
```

Activate the environment on Windows:

```powershell
.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the service using the FastAPI application module configured in that folder. For example, if the application is exposed as `app.main:app`:

```bash
uvicorn app.main:app --reload --port 8001
```

AI service health endpoint:

`http://127.0.0.1:8001/health`

### Step 4: Set Up the Rights Compliance Service

Open another terminal:

```bash
cd rights-compliance-service
python -m venv .venv
```

Activate the environment on Windows:

```powershell
.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the FastAPI application using its configured module. For example:

```bash
uvicorn app.main:app --reload --port 8002
```

Rights service health endpoint:

`http://127.0.0.1:8002/health`

### Step 5: Start the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend URL:

`http://localhost:5173`

**Important:** The AI and rights service startup commands assume the application module is `app.main:app`. If the actual entry point differs, use the module specified in that service's source code or README.

---

## 7. API Endpoints

The Node.js backend exposes the following endpoints:

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Backend welcome message |
| GET | `/api/health` | Backend health check |
| GET | `/api/assets` | Retrieve asset records |
| POST | `/api/assets` | Create an asset record |
| POST | `/api/assets/upload` | Upload an image |
| POST | `/api/assets/:id/verify` | Verify an uploaded asset |
| GET | `/api/assets/:id` | Retrieve an asset |
| GET | `/api/about` | Retrieve project information |

### Verification Request

```http
POST /api/assets/3/verify
```

The verification endpoint runs the available integrity, provenance, and rights checks and returns a combined result.

### Example Response Structure

```json
{
  "decision": "FLAG",
  "assetId": 3,
  "sha256": "example_sha256_hash",
  "aiAnalysis": {
    "status": "flag"
  },
  "rightsAnalysis": {
    "status": "PASS"
  },
  "evidence": {
    "fileExists": true,
    "hashVerified": true
  }
}
```

*This is an illustrative response structure, not a guaranteed fixed response. Actual fields and values depend on the analysis results.*

---

## 8. Decision Engine

VeriTrustAI uses three possible assessment outcomes.

| Decision | Meaning |
|---|---|
| GO | Available checks did not identify a significant configured risk. |
| FLAG | One or more checks require additional investigation. |
| BLOCK | A configured restriction or high-risk condition prevents approval. |

The decision is based on the evidence available to the system and the configured rules.

A missing C2PA credential does not prove that an image is AI-generated or manipulated. Similarly, a high AI-classifier score is an estimate, not conclusive proof.

A rights-registry match indicates potential rights exposure and should be reviewed. No registry match does not guarantee legal clearance.

---

## 9. Current Limitations

VeriTrustAI is currently a proof-of-concept implementation.

- AI-generation classification is probabilistic.
- Metadata may be missing, stripped, or modified.
- C2PA information is not available for every image.
- Rights analysis uses a sample registry and configured policies.
- Registry matching does not establish legal ownership or infringement.
- Human review is required for uncertain or high-risk cases.
- Production-grade authentication, authorization, and deployment hardening are future improvements.
- Full video and audio verification are not yet part of the implemented image workflow.

---

## 10. Future Enhancements

- Expanded image, audio, and video verification.
- More comprehensive C2PA provenance support.
- Larger rights and licensing registries.
- Improved explainability and evidence reports.
- User authentication and role-based access.
- Audit logs and verification history.
- Cloud storage and scalable deployment.
- Human review and approval workflows.
- More advanced policy and brand-safety checks.

---

## 11. Team Contributions

VeriTrustAI is developed as a collaborative project.

The project is organized into the following modules:

- Frontend and user experience
- Backend API and database integration
- AI provenance analysis
- Rights compliance and policy analysis

Individual contributions can be documented here as the team finalizes its project responsibilities.

---

## 12. Disclaimer

VeriTrustAI is an experimental media verification and decision-support platform.

Its outputs should not be treated as definitive AI-detection results, legal opinions, copyright determinations, or guarantees of authenticity. Final publication decisions should involve appropriate human review.

---

## 13. Repository

**GitHub:** https://github.com/Ar-chi-03/VeriTrust-AI

---

**VeriTrustAI — Verify Before You Publish.**
