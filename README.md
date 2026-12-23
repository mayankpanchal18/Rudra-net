# Rudra-Net — Real-Time Coercion & Mule-Cascade Defense System

**Dunesday 2026 (IGDTUW) · Track 1: Project Doomsday — The Multiverse Protocol**

## Architecture
- `backend/`: Python 3.11 + FastAPI + `NetworkX` + `scikit-learn` (`IsolationForest`)
  - `scorer.py`: Layer 1 Pre-PIN Two-Lock Edge Scoring Engine (DPDP Act 2023 compliant, single-clue cap, Lock 1 & Lock 2, 250ms fail-open).
  - `graph_engine.py`: Layer 2 Sliding-Window Mule-Cascade Graph (catches uneven splits via flow-through mass balance, hop latency, and `IsolationForest`), Blast-Radius BFS, and automated quarantine.
  - `simulator.py`: 6 deterministic demo scenarios (Normal + Coercion + Network Attack).
- `frontend/`: React + TypeScript + Tailwind CSS + Framer Motion + React Flow
  - Includes Dark Mode Wipe, Number Odometer, Text Decode, Drag Lift nodes, Avatar Fan Out, Toast Stack, Swipe Actions, Checkmark Draw, Carousel Depth, and Delete Collapse.

## Quick Start
Double-click `start_rudra.bat`, or run manually in two terminals:

1. **Backend:**
   ```powershell
   cd backend
   .\.venv\Scripts\uvicorn.exe main:app --host 127.0.0.1 --port 8000
   ```
2. **Frontend:**
   ```powershell
   cd frontend
   npm.cmd run dev
   ```
Open **http://localhost:5173**.
