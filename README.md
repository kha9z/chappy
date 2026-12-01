<p align="center">
  <a href="https://chappy-1mm6.onrender.com">
    <img src="https://img.shields.io/badge/_LAUNCH_CHAPPY-Visit_the_live_app-7B2CBF?style=for-the-badge" alt="Launch Chappy">
  </a>
</p>

# Chappy

Chappy is a web-based chat application inspired by classic IRC clients such as mIRC. Users can register, communicate in public channels, send private messages and use AI to summarize channel conversations.

## Features

User registration and login
Password hashing and authentication
Public chat channels
Locked channels for authenticated users
Private messaging between users
Create and delete channels
Delete your own user account
AI-powered channel conversation summaries
User and channel lists
Retro-inspired mIRC interface

# Technologies

**Frontend**

React
TypeScript
Vite
React Router
Zustand

**Backend**

Node.js
Express
TypeScript
Zod
AWS DynamoDB
JSON Web Tokens (JWT)
Google Gemini API

# Project structure

```text
chappy/
├── backend/
│   ├── src/
│   └── package.json
├── frontend/
│   ├── src/
│   └── package.json
├── packages/
│   └── shared/
├── package.json
└── README.md
```

## Installation

Clone the repository:

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd chappy
```

Install dependencies from the project root:

```bash
npm install
```

## Environment variables

Create a file named `.env` inside the `backend` directory.

Use `backend/.env.example` as a template.

The following environment variables are required:

| Variable         | Description                               |
| ---------------- | ----------------------------------------- |
| `PORT`           | Backend server port (default: 6767)       |
| `AWS_REGION`     | AWS region for DynamoDB                   |
| `JWT_SECRET`     | Secret used to sign authentication tokens |
| `GEMINI_API_KEY` | Google Gemini API key                     |

Example:

```env
PORT=6767
AWS_REGION=eu-north-1
JWT_SECRET=your_secret_here
GEMINI_API_KEY=your_api_key_here
```

## Running the application

Open two terminal windows from the project root.

**Terminal 1 – Backend**

```bash
npm run restart-server
```

This builds the backend and starts the API.

The backend runs at:

```text
http://localhost:6767
```

**Terminal 2 – Frontend**

```bash
npm run dev:frontend
```

Vite will display the local frontend address in the terminal.

## Available root commands

| Command                  | Description                            |
| ------------------------ | -------------------------------------- |
| `npm run dev:frontend`   | Starts the frontend development server |
| `npm run dev:backend`    | Builds and starts the backend          |
| `npm run build:frontend` | Builds the frontend                    |
| `npm run build:backend`  | Builds the backend                     |
| `npm run start:backend`  | Starts the compiled backend            |
| `npm run restart-server` | Builds and starts the backend          |
