# Paperwork Creator — Firebase Edition

Multi‑tenant web app for invoices, receipts, credit notes & contracts. Uses **Firebase**:
- Auth (Email/Password)
- Firestore (companies, clients, documents, memberships)
- Storage (brand assets + PDFs)

## Quick start
1) **Create Firebase project** → Add **Web app** → copy config.
2) **Enable Email/Password** in Authentication.
3) **Create Firestore (production mode)**.
4) **Create Storage bucket** (default).
5) Duplicate `.env.example` → `.env.local` and paste your web config.
6) `npm install` then `npm run dev` (Vite on http://localhost:5173).

## Firestore collections
- `companies`: { name, currency?, vatRate?, logoURL?, stampURL?, signatureURL?, createdBy, createdAt }
- `companyUsers`: { companyId, userId, role }  // owner/admin/member
- `clients`: { companyId, name, email, phone? }
- `documents`: {
    companyId, clientId, type ('invoice'|'receipt'|'credit-note'|'contract'),
    issueDate, dueDate?, totals { subTotal, tax, discount, total },
    data, pdfURL?, createdAt, createdBy
  }

## Minimal security rules (adapt to your needs)
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function authed() { return request.auth != null; }
    match /companies/{id} {
      allow read: if authed();
      allow create: if authed();
      allow update, delete: if authed();
    }
    match /companyUsers/{id} {
      allow read, write: if authed();
    }
    match /clients/{id} {
      allow read, write: if authed();
    }
    match /documents/{id} {
      allow read, write: if authed();
    }
  }
}
service firebase.storage {
  match /b/{bucket}/o {
    match /{allPaths=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```
> Tighten these rules in production (e.g., check membership on `companyId`).

## Notes
- PDFs are generated in the browser with **jsPDF** and uploaded to Storage.
- Logos/stamps/signatures are uploaded once per company and auto‑applied.
- Extend `src/documents/templates.ts` to add new document types.
