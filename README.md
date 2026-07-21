# Skylark Drones AI Business Intelligence Agent 🛰️💼

An advanced, full-stack Conversational Business Intelligence (BI) and Executive Analytics Platform designed for leadership and operational teams. This application securely connects to Monday.com boards, ingests and normalizes messy data (e.g. deals and work orders), executes real-time data quality monitoring, and provides an intelligent conversational agent powered by the Google Gemini API to deliver 100% mathematically accurate, deterministic insights and executive briefings.

---

## 📋 Assignment Objective
The core objective of this project is to solve the classic enterprise problem of **"dirty data" and fragmented reporting**. In real-world environments like Monday.com, fields often contain unstructured formats, text annotations in currency inputs, inconsistent dates, duplicate entries, or missing data. 

This platform bridges the gap by:
1. **Live Data Ingestion**: Building a direct, robust client-server Monday.com API v2 sync pipeline.
2. **Deterministic Processing**: Implementing a server-side ingestion and cleaning pipeline that parses anomalous entries into structured types.
3. **Conversational BI & AI Synthesis**: Interacting with an AI assistant that reasons over pre-calculated aggregate datasets, eliminating "AI hallucinations" while retaining natural language fluency.
4. **Visual Analytics**: Providing a rich, responsive executive dashboard with interactive charts, progress gauges, and real-time alerts.

---

## 🌟 Key Features

### 1. Ingestion Pipeline & Monday.com Integration
*   **Direct API Connection**: Seamlessly connects to Monday.com's API v2 using GraphQL.
*   **Deals Board & Work Orders Ingestion**: Syncs all items, columns, statuses, and values from arbitrary Monday.com board structures.
*   **Cursor-Based Pagination**: Supports paginated queries using GraphQL complexity limits, allowing large scale boards (hundreds/thousands of rows) to be synced efficiently.
*   **Demo Mode Fallback**: Gracefully falls back to high-fidelity, representative CSV snapshots of Skylark's deals and work orders when MONDAY_API_TOKEN is missing or disabled in development.

### 2. High-Precision Data Cleaning & Normalization
*   **Currency Parsing**: Strips currency signs, commas, text annotations (e.g. *"Rs."*, *"Lakhs"*, *"Cr"*, *"Excl GST"*, *"pending approval"*), and converts them to precise floating-point numbers.
*   **Numeric Normalization**: Resolves broken formulas, Excel style `#VALUE!` references, and blank entries to consistent numerical zeros with telemetry tracking.
*   **Date Standardization**: Resolves disparate ISO formats, local Indian/US formats, and messy date values (e.g., `"31/12/2025"`, `"2025-12-31"`) to clean `YYYY-MM-DD` strings.
*   **Status & Category Normalization**: Categorizes erratic text statuses into predictable system categories (e.g., `Open`, `Won`, `Dead` for Deals).
*   **Duplicate Elimination**: Detects and merges overlapping board items or rows using deterministic composite keys.

### 3. Data Quality & Observability Logs
*   **Real-time Cleaning Logs**: Generates a clear, visual auditing timeline of every correction made (e.g., missing values resolved, date reformats, duplicate detections).
*   **Ingestion Status & Timestamps**: Clear reporting on exact records imported, last sync success states, and live vs. fallback status.
*   **Data Quality Score**: Calculates a live health index (percentage of clean records) to give leadership full confidence in the analytics.

### 4. Conversational AI / BI Agent (hallucination-free!)
*   **Deterministic Reasoning Engine**: Uses a server-side "Reference Aggregator" that feeds the AI pre-calculated, deterministic tables (by Sector, Stage, Status, Receivables, etc.) directly in the prompt context. This ensures that **no AI calculations are hallucinated** and every single numeric value matches the database exactly.
*   **Advanced Formatting**: Responses are formatted into clean, interactive GitHub-Flavored Markdown tables with horizontal scrolling and responsive layouts.
*   **Contextual Visualizations**: The AI can dynamically append custom-tailored charts (bar, pie, area, or line) in its chat stream, which are parsed and rendered as rich, interactive SVG components on the client side.

### 5. Executive & Leadership Dashboards
*   **Key Financial KPIs**: Aggregates Active Pipeline Value, Billed Revenue, Revenue Collection Efficiency Rate, Outstanding Accounts Receivable (AR), and Operational Risks.
*   **Sector Performance**: Visualizes deals count, pipelines, budgets, collected funds, and receivables sorted by business sectors (Mining, Railways, Renewables, Powerline, etc.).
*   **Deal stage Funnels & Work Order Distributions**: Clean visual graphics depicting project and lead flows.
*   **Priority AR Targets**: A quick-action bento card showing the top 10 outstanding accounts receivable sorted descending by value for cash-flow focus.

---

## 🏗️ System Architecture

The application is built on a high-efficiency **Full-Stack (Client-Server)** architecture to ensure absolute credential security, API proxying, and performance.

```
┌───────────────────────────────────────────────────────────────────────────┐
│                                CLIENT (SPA)                               │
│  ┌───────────────────────┐ ┌─────────────────────────┐ ┌───────────────┐  │
│  │  Executive Dashboard  │ │   Conversational BI     │ │ Data Quality  │  │
│  │ (KPI Cards & Charts)  │ │ (ReactMarkdown + GFM)   │ │  Audit Log    │  │
│  └───────────┬───────────┘ └────────────┬────────────┘ └───────┬───────┘  │
└──────────────┼──────────────────────────┼──────────────────────┼──────────┘
               │                          │                      │
               ▼                          ▼                      ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                          EXPRESS SERVER (PORT 3000)                       │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │  API Gateway / Router                                               │  │
│  │  • /api/sync   • /api/config   • /api/chat                          │  │
│  └──────────────────────────────────┬──────────────────────────────────┘  │
│                                     │                                     │
│  ┌──────────────────────────────────▼──────────────────────────────────┐  │
│  │  Data Processing Pipeline                                           │  │
│  │  • Normalizer & Cleaner (Dates, Currency, Status, Deduplication)    │  │
│  │  • Deterministic Pre-aggregator (Mathematical calculations)         │  │
│  └──────┬───────────────────────────────────────────────────────┬──────┘  │
│         │                                                       │         │
│         ▼                                                       ▼         │
│  ┌───────────────┐                                       ┌──────────────┐ │
│  │  Monday Client│                                       │  Gemini SDK  │ │
│  │ (GraphQL Sync)│                                       │ (generate)   │ │
│  └──────┬────────┘                                       └──────┬───────┘ │
└─────────┼───────────────────────────────────────────────────────┼─────────┘
          │ (Server-side API Call)                                │ (Secure proxy)
          ▼                                                       ▼
 ┌─────────────────┐                                     ┌─────────────────┐
 │   Monday.com    │                                     │   Google Gemini │
 │   API v2 GQL    │                                     │   AI Engine     │
 └─────────────────┘                                     └─────────────────┘
```

---

## 🛠️ Technology Stack

*   **Frontend**: React 19 (TypeScript), Vite 6, Tailwind CSS, Lucide Icons, Framer Motion (`motion`).
*   **Backend**: Node.js, Express (TypeScript via `tsx`), Esbuild.
*   **AI Integration**: Google `@google/genai` TypeScript SDK (utilizing `gemini-3.5-flash`).
*   **Data Visualization**: Recharts, D3.
*   **Markdown Parsing**: `react-markdown` + `remark-gfm` (for responsive, readable GitHub tables).

---

## 🔒 Security Approach

1.  **Credential Isolation**: No Monday.com API tokens or Gemini API keys are *ever* exposed, printed, or sent to the client browser.
2.  **Server-Side Proxies**: The browser communicates only with `/api/chat` and `/api/sync` endpoints. The server proxies the requests to Google and Monday.com, hiding all keys behind standard Node environment variables.
3.  **Strict Git Exclusion**: `.gitignore` is pre-configured to block pushing `.env` files or other sensitive credentials to public repositories.

---

## 🚀 Installation & Local Development Setup

Follow these simple steps to run the complete workspace locally.

### Prerequisites
*   Node.js (v18 or higher recommended)
*   npm or Bun

### 1. Clone & Install Dependencies
```bash
# Install package dependencies
npm install
```

### 2. Configure Environment Variables
Copy the `.env.example` file and rename it to `.env`:
```bash
cp .env.example .env
```

Open the newly created `.env` file and enter your API keys and Board IDs:
```env
# Google Gemini API Key
GEMINI_API_KEY="AIzaSyYourGeminiAPIKeyHere"

# Monday.com API v2 credentials (leave blank to run in high-fidelity Demo/CSV mode)
MONDAY_API_TOKEN="your_monday_personal_access_token"
DEALS_BOARD_ID="12345678"
WORK_ORDERS_BOARD_ID="87654321"

# The deployment URL (Optional)
APP_URL="http://localhost:3000"
```

### 3. Start the Development Server
This runs the full-stack server-side application using `tsx` on port `3000`, routing assets and hot-module proxying cleanly.
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Build and Verify Production Run
```bash
# Builds the Vite bundle and compiles the TypeScript server to dist/server.cjs
npm run build

# Runs the self-contained production bundle
npm run start
```

---

## 🔌 How to Connect your Monday.com Boards

If you have a live Monday.com workspace, map your boards by identifying the correct column IDs. Ensure your Monday.com boards have columns that map semantically to these attributes:

### Deals Board Schema Expected:
*   **Deal Name**: Item title
*   **Deal Status**: Column representing current status (`Open`, `Won`, `Dead`/`Lost`)
*   **Deal Stage**: Funnel position (`Lead`, `Proposal`, `Negotiation`, etc.)
*   **Deal Value**: Est. value (handling any currency markers)
*   **Sector / Service**: Business vertical (Mining, Railways, Renewables, etc.)
*   **Closure Probability**: Estimated percentage closing chance
*   **Target Close Date**: Due/Date column

### Work Orders Board Schema Expected:
*   **Deal/Client Name**: Related customer/deal
*   **Work Order Serial**: Serial number or tracking code
*   **Execution Status**: Status (`In Progress`, `Struck`, `Pause`, `Completed`, etc.)
*   **Billed Value (Excl. GST)**: Total billed amount (excluding taxes)
*   **Collected Amount (Incl. GST)**: Realized revenue (including Indian GST)
*   **Outstanding Receivable**: Uncollected outstanding balance

*Note: In the Settings tab of the application, you can easily switch between "Demo Snapshot Mode" and "Live Ingestion Mode" at the click of a button. In live mode, click **"Test & Ingest Live Boards"** to run the parser.*

---

## 💬 5 Demonstrated Validation Questions

You can test the Conversational BI Agent in the Sidebar Chat using these exact questions to verify its multi-source data cross-referencing capabilities:

1.  **"How many Deals and Work Orders are currently in Monday.com?"**
    *   *Result*: Verifies that the platform has successfully pulled and merged records from both boards, displaying correct, precise live counts.
2.  **"Which sector has the highest active pipeline value?"**
    *   *Result*: The agent analyzes all Deals in `Open` status, aggregates their values by `Sector`, identifies `Tender` or the correct vertical, and returns the calculated sum.
3.  **"List the top 10 outstanding receivables in a table."**
    *   *Result*: Renders a beautiful GFM table listing the highest uncollected accounts receivable, sorted descending, with customer names, sectors, and values.
4.  **"Show me the execution status distribution with counts."**
    *   *Result*: Generates a markdown table displaying each work order execution status (e.g. Completed, In Progress, Struck) alongside counts and total billed values.
5.  **"Prepare a leadership update for today's board meeting."**
    *   *Result*: Compiles a comprehensive, professional board update detailing Financial Highlights (total contract values, revenues, receivables, collections efficiency), Sector Performance tables, Operational Risks (stuck work orders), and Actionable Strategic Recommendations, complete with an interactive comparative bar chart.

---

## 📂 Project Structure

```
├── .env.example              # Template for environment variables (safe for Git)
├── .gitignore                # Git ignore configuration
├── package.json              # Project dependencies and deployment scripts
├── server.ts                 # Full-stack Express server, API routers, and Gemini integration
├── tsconfig.json             # TypeScript configuration
├── vite.config.ts            # Vite config containing React compilation
├── src/
│   ├── main.tsx              # React entry point
│   ├── index.css             # Tailwind 4 directive imports and typography custom-themes
│   ├── types.ts              # Global TypeScript interfaces for clean mapping
│   ├── data/
│   │   ├── normalizer.ts     # Core ingestion, currency/date parsing, and cleaning logs logic
│   │   ├── rawCsvData.ts     # Snapshot fallback of Deals board
│   │   └── rawWorkOrdersCsvData.ts # Snapshot fallback of Work Orders board
│   └── components/
│       ├── ExecutiveDashboard.tsx   # Real-time visual metrics, cards, and interactive charts
│       ├── DataQualityExplorer.tsx # Interactive logs, status displays, and health index gauges
│       ├── SidebarChat.tsx         # AI BI chatbot with markdown tables and chart parsing
│       ├── LeadershipReport.tsx    # Presentation-ready slide board update compiler
│       └── MondaySettings.tsx      # Secure credentials validator and boards config controller
```

---

## 📐 Key Design Decisions

*   **100% Client-Side Markdown with GFM**: We use `react-markdown` supplemented by `remark-gfm` to guarantee that all tables generated by Gemini render as beautiful, native, responsive HTML tables rather than raw markdown code.
*   **Deterministic Prompts**: We bypass the standard LLM calculation limits by feeding Gemini pre-computed JSON and Markdown reference blocks inside the system instructions at every API call. The AI behaves as a semantic summarizer and presentation engine rather than a calculator, ensuring complete mathematical precision.
*   **Dual-In-One Theme**: We paired high-contrast typography ("Inter" sans-serif and "JetBrains Mono" code tags) with soft off-whites and dark slate dividers, achieving a high-end corporate analytical interface that remains lightweight and responsive.
