# Shift Planning Tool

Under Construction

## Environment Variables

The application requires several environment variables to connect to Cosmos DB.  
When developing locally, create a `.env` file in the project root or provide
these values through your deployment configuration.

Required variables:

- `COSMOS_ENDPOINT`
- `COSMOS_KEY`
- `DATABASE_ID`
- `CONTAINER_ID`

The Express server optionally respects a `PORT` variable to control which port
it listens on. When not provided it defaults to `3000`.

Example `.env` file:

```
COSMOS_ENDPOINT=<your-endpoint>
COSMOS_KEY=<your-key>
DATABASE_ID=ShiftPlanningDB
CONTAINER_ID=ShiftPlanning
```

The `.env` file is listed in `.gitignore` and should not be committed to the
repository.

## Running Locally

Before starting the application ensure that:

- You are using **Node.js 20** (run `nvm use` to match the version in
  `.nvmrc`).
- A `.env` file exists with the variables from the [Environment Variables](#environment-variables)
  section.
- All dependencies are installed via `npm install`.

### Start the servers

1. Start the Express API server:

   ```bash
   node backend/server.js
   ```

   The server listens on the port defined by the `PORT` environment variable or
   defaults to `3000`.

2. In a separate terminal, start the Next.js development server:

   ```bash
   npm run dev
   ```

 codex/document-installation-and-setup-process
   This runs the Next.js app in development mode on port `3000` by default.

## Installing Dependencies

Run `npm install` in the project root to install all Node.js dependencies. If you update or remove packages, re-run this command to keep `node_modules` in sync.

## Running Tests

The project uses Jest for unit testing. Execute the following command to run all tests:
=======
This runs the Next.js app in development mode on port `3000` by default.

## Installing Dependencies

Run `npm install` from the project root to install all required runtime and
development dependencies. The command reads the `package.json` file and
downloads everything needed for both building and testing the application.

If you have `nvm` installed, the included `.nvmrc` file specifies Node.js 20.
Running `nvm use` before installing ensures the correct version is active.

For convenience you can execute `./scripts/setup.sh` to automatically run
`npm install` and see reminders for how to test and build the project.

## Running Tests

After installing dependencies, run the Jest test suite with:
main

```bash
npm test
```
codex/document-installation-and-setup-process
## Building

Create a production build of the Next.js app with:
=======
## Building the Application

Create an optimized production build of the Next.js app using:
main

```bash
npm run build
```
codex/document-installation-and-setup-process

The compiled output is written to the `out` directory.

### Automated Setup

A `setup.sh` script is provided to automate installing dependencies, running tests and building the project. Run it from the project root with:

```bash
bash setup.sh
```
=======
main
