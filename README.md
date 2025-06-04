Shift Planning Tool
A full-stack application for managing employee scheduling and reporting.
Built with Next.js (static export) + Express API + Azure Cosmos DB.
Deployed via Azure Static Web Apps.

📁 Project Structure
bash
Copy
Shift_Planning_Tool2/
├── api/                # Express backend (Cosmos DB connection, routes, etc.)
├── pages/              # Next.js frontend pages
├── out/                # Static export output (after `npm run export`)
├── .github/workflows/  # GitHub Actions CI/CD config
🌐 Environment Variables
Create a .env file in the root directory with the following variables:

ini
Copy
COSMOS_ENDPOINT=<your-endpoint>
COSMOS_KEY=<your-key>
DATABASE_ID=ShiftPlanningDB
CONTAINER_ID=ShiftPlanning
PORT=3000  # Optional, defaults to 3000
✅ This file is .gitignored and should never be committed.

🧪 Local Development
Step 1: Install dependencies
bash
Copy
npm install
cd api && npm install --omit=dev
The frontend and backend have their own dependencies.

Step 2: Start local servers (Dev Mode)
Start the Express API:
bash
Copy
node api/server.js
Start the Next.js dev server:
bash
Copy
npm run dev
By default, both will run on http://localhost:3000 unless overridden by the PORT env variable.

🚀 Building for Production
Generate a static export of the Next.js frontend:

bash
Copy
npm run build
npm run export
Output is written to the out/ directory.

This is what Azure uses to serve the frontend.

🔧 Automated Setup
You can run the helper script:

bash
Copy
bash setup.sh
This will:

Run npm install

Install backend dependencies

Show instructions for testing and building

✅ Running Tests
Run the test suite using:

bash
Copy
npm test
Jest is used for unit testing frontend components.

🌍 Deployment
This app is deployed via GitHub Actions to Azure Static Web Apps.

✨ Features:
Static frontend hosted from out/

Express API deployed from /api

Cosmos DB connection secured via environment variables

HTTPS & custom domains via Azure

🛠 Custom Domains (Optional)
To add a custom domain:

Go to your Static Web App in the Azure Portal

Click Custom domains > + Add

Follow the DNS setup (TXT or CNAME) as instructed

Azure will automatically provision an SSL cert

🧩 Tech Stack
Next.js

Express

Azure Static Web Apps

Azure Cosmos DB

GitHub Actions

👤 Author
James “RipBeeVos” Grant
Cybersecurity student & builder of things

