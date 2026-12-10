# VeriTrustAI
### Pre-Publication Media Verification & Trust Assessment

VeriTrustAI is a media verification platform designed to help organizations assess digital images before publishing them. It combines file integrity checks, metadata and provenance analysis, AI-generated content risk signals, and rights-compliance checks into a unified assessment.

The platform produces one of three decisions:

- **GO** – No significant risk was identified by the available checks.
- **FLAG** – Further human review is recommended.
- **BLOCK** – A configured restriction or high-risk condition prevents approval.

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
## 5. Decision Engine

VeriTrustAI uses three possible assessment outcomes.

| Decision | Meaning |
|---|---|
| GO | Available checks did not identify a significant configured risk. |
| FLAG | One or more checks require additional investigation. |
| BLOCK | A configured restriction or high-risk condition prevents approval. |

The decision is based on the evidence available to the system and the configured rules.

A missing C2PA credential does not prove that an image is AI-generated or manipulated. Similarly, a high AI-classifier score is an estimate, not conclusive proof.

A rights-registry match indicates potential rights exposure and should be reviewed. No registry match does not guarantee legal clearance.

## 6. Current Limitations

VeriTrustAI is currently a proof-of-concept implementation.

- AI-generation classification is probabilistic.
- Metadata may be missing, stripped, or modified.
- C2PA information is not available for every image.
- Rights analysis uses a sample registry and configured policies.
- Registry matching does not establish legal ownership or infringement.
- Human review is required for uncertain or high-risk cases.
- Production-grade authentication, authorization, and deployment hardening are future improvements.
- Full video and audio verification are not yet part of the implemented image workflow.

## 7. Future Enhancements

- Expanded image, audio, and video verification.
- More comprehensive C2PA provenance support.
- Larger rights and licensing registries.
- Improved explainability and evidence reports.
- User authentication and role-based access.
- Audit logs and verification history.
- Cloud storage and scalable deployment.
- Human review and approval workflows.
- More advanced policy and brand-safety checks.

## 8. Team Contributions

VeriTrustAI is developed as a collaborative project.

The project is organized into the following modules:

- Frontend and user experience
- Backend API and database integration
- AI provenance analysis
- Rights compliance and policy analysis

Individual contributions can be documented here as the team finalizes its project responsibilities.

## 9. Repository

**GitHub:** https://github.com/Ar-chi-03/VeriTrust-AI

---

**VeriTrustAI — Verify Before You Publish.**
