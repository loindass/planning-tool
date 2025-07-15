# Shift Planning Tool

**Status:** LIVE 
 
[📁 GitHub Repo](https://github.com/RipBee-Vos/Shift_Planning_Tool2)

---

## ⚙️ Environment Variables

This application requires several environment variables to connect to **Cosmos DB**.  
When developing locally, create a `.env` file in the project root or configure the deployment environment accordingly.

**Required variables:**
- `COSMOS_ENDPOINT`
- `COSMOS_KEY`
- `DATABASE_ID`
- `CONTAINER_ID`

**Optional:**
- `PORT` – Port used by the Express server (defaults to `3000`)

### Example `.env` file
```env
COSMOS_ENDPOINT=<your-endpoint>
COSMOS_KEY=<your-key>
DATABASE_ID=ShiftPlanningDB
CONTAINER_ID=ShiftPlanning
```

> ⚠️ `.env` is listed in `.gitignore` and should **not** be committed to source control.

---

## 🚀 Running Locally

### Prerequisites
- **Node.js 20** (use `nvm use` to activate version from `.nvmrc`)
- A valid `.env` file as described above
- Dependencies installed via `npm install`

### Start the servers

1. **Start the Express backend server**  
   In one terminal:
   ```bash
   node backend/server.js
   ```

2. **Start the Next.js frontend server**  
   In a second terminal:
   ```bash 
   npm run dev
   ```

> App runs locally on [http://localhost:3000](http://localhost:3000)

---

## 📦 Installing Dependencies 

From the root of the project, run:

```bash
npm install
```

This installs all required Node.js dependencies for both runtime and development.  
If using `nvm`, run:

```bash
nvm use
```

> 💡 You can also use the `setup.sh` script to streamline installation, testing, and building.

---

## 🧪 Running Tests

This project uses **Jest** for unit testing.

To execute all tests:

```bash
npm test
```

---

## 🏗 Building the Application

To generate an optimized production build of the Next.js app:

```bash
npm run build
```

Build artifacts will be created in the `out` directory.

---

## ⚡ Automated Setup

Use the provided shell script to automate setup tasks:

```bash
bash setup.sh
```

This script will:
- Install dependencies
- Run tests
- Build the application

---

## 📄 License

This project is licensed under the [MIT License](https://opensource.org/licenses/MIT).

> You are free to use, modify, distribute, and build upon this software for personal or commercial use — just include the original license.
