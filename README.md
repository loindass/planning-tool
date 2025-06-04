# 🧠 Shift Planning Tool

> A full-stack scheduling and reporting tool built with **Next.js**, **Express**, and **Azure Cosmos DB**.  
> Deployed using **Azure Static Web Apps** and **GitHub Actions**.

---

## 📁 Project Structure

Shift_Planning_Tool2/
├── api/                # Express backend
│   ├── server.js
│   └── package.json
├── pages/              # Next.js pages
├── out/                # Static export output
├── public/             # Static assets (if any)
├── components/         # React components
├── node_modules/
├── .env
├── .gitignore
├── next.config.js
├── package.json
├── README.md
└── .github/
    └── workflows/
        └── deploy.yml

---

## 🔐 Environment Variables

Create a `.env` file in the **root** of the project with:

```env
COSMOS_ENDPOINT=<your-endpoint>
COSMOS_KEY=<your-key>
DATABASE_ID=ShiftPlanningDB
CONTAINER_ID=ShiftPlanning
PORT=3000  # Optional, defaults to 3000

✅ .env is gitignored and should not be committed.

---

💻 Local Development

1. Install dependencies
npm install    # Installs frontend dependencies
cd api && npm install --omit=dev  # Installs backend (Express) deps

2. Run in development mode
Start the Express API
node api/server.js

In a second terminal, start the Next.js dev server
npm run dev
By default, both will run on http://localhost:3000, unless you override PORT in your .env.

---

🚀 Production Build
npm run build
npm run export

Output is written to /out
This is deployed by Azure as a static site

🛠 Automated Setup Script
Run the setup helper:
bash setup.sh
This script will:

Install frontend and backend dependencies

Remind you how to build and test the project

---

🧪 Running Tests
To run all unit tests using Jest:
npm test
Tests are located in __tests__/ and use React Testing Library.

---

☁️ Deployment
Deployed via GitHub Actions to Azure Static Web Apps.

Features
🔹 Static frontend hosted from /out

🔹 Express API served from /api

🔹 Cosmos DB access secured via environment variables

🔹 HTTPS + automatic SSL

🔹 CI/CD via .github/workflows

---

🌐 Custom Domains
To add a custom domain:

Open your Static Web App in the Azure Portal

Go to Custom domains

Click + Add

Follow instructions to add a TXT or CNAME record at your domain registrar

Azure provisions the SSL cert for you

---

🧩 Tech Stack
Next.js

Express

Azure Static Web Apps

Azure Cosmos DB

GitHub Actions

Jest

---

👤 Author
James “RipBeeVos” Grant
