# GhostTyper Pro 🚀

[![Node.js Version](https://img.shields.io/badge/Node.js-v18+-green.svg)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

**GhostTyper Pro** is an autonomous, zero-focus background keystroke synthesizer and developer productivity tool. It emulates natural human typing patterns (speed variance, cadence profiles, typo corrections) to stream formatted code directly into background browser tabs or desktop IDEs without stealing window focus.

Built with a precision CAD/Industrial Blueprint interface, a high-throughput Node.js WebSocket communication hub, a Chrome Manifest V3 extension, and a native C# Win32 keystroke synthesis engine.

---

## 🏗️ System Architecture

```text
+-----------------------------------------------------------------------------------+
|                            CAD BLUEPRINT DASHBOARD                                |
|                        (HTML5 / Canvas / JavaScript)                              |
|                                                                                   |
|  - Source Buffer & Syntax Highlighter        - Cadence Selector (Stealth/Turbo)   |
|  - Live Tab / Window Process Inspector       - WebSocket Client                   |
+--------------------------------------+--------------------------------------------+
                                       |
                             (WebSocket: Port 5050)
                                       |
                                       v
+-----------------------------------------------------------------------------------+
|                        CENTRAL ROUTING SERVER (Node.js)                           |
|                                                                                   |
|  - Real-time WebSocket Protocol Hub         - Subprocess Process Manager          |
|  - Target Tab Registration & State Pool      - Buffer Normalizer & Protocol Bridge |
+------------------------+-----------------------------------+----------------------+
                         |                                   |
           (Internal Tab Messages)                  (Standard Input Pipe)
                         |                                   |
                         v                                   v
+-----------------------------------+     +-----------------------------------------+
|     CHROME EXTENSION (MV3)        |     |     NATIVE C# WIN32 ENGINE              |
|                                   |     |                                         |
|  - Monaco & CodeMirror Injector   |     |  - Win32 SendInput Keystroke Pipeline   |
|  - DOM Event Synthesizer          |     |  - Foreground Window Lock & Attach      |
|  - 100% Background Execution      |     |  - Global Hotkey Interceptors (F8, ESC) |
+-----------------------------------+     +-----------------------------------------+
```

---

## 🌟 Key Features

- **Multi-Cadence Typing Profiles**:
  - `STEALTH`: Human-like typing with 80–140ms delays and random natural pauses.
  - `NATURAL`: Balanced cadence (30–70ms) with cadence bursts.
  - `TURBO`: High-speed synthetic streaming (5–15ms).
- **Editor-Aware Injection**: Communicates directly with tab instances of Monaco, CodeMirror, and standard textareas, bypassing restrictive DOM keystroke throttling.
- **Hardware-Level Desktop Dispatch**: Uses unmanaged C# Win32 `SendInput` APIs to type into desktop applications (VS Code, Notepad, Dev-C++) without clipboard pasting.
- **Global Emergency Intercepts**:
  - `F8`: Global Pause / Resume typing toggle.
  - `ESC`: Instant emergency abort.

---

## 🛠️ Prerequisites

1. **[Node.js](https://nodejs.org/en/download/)** (v18+ or v20+ recommended).
2. **Windows OS** (required for the C# Win32 unmanaged keystroke dispatch engine).

---

## 📥 Installation & Setup

### 1. Clone the Repository
```bash
git clone https://github.com/TakshakSinghania/ghosttyper-pro.git
cd ghosttyper-pro
```

### 2. Install Dependencies & Run Tests
```bash
npm install
npm test
```

### 3. Start the Server
```bash
npm start
# OR double-click start.bat
```
*Opens the CAD dashboard at `http://localhost:5050`.*

---

## 🔌 Installing the Chrome Extension (Tab Dispatch)

To stream code directly into browser tabs (LeetCode, HackerRank, CodeChef):

1. Open your Chromium browser (Chrome, Edge, Brave) and navigate to `chrome://extensions/`.
2. Enable **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select the `extension/` folder in this repository.
4. Open the target editor in a separate browser window and select it on the GhostTyper dashboard.

---

## 🧪 Automated Testing

Run the test suite:

```bash
npm test
```

Verifies:
* Stealth, Natural, and Turbo delay range calculations.
* Cross-platform CRLF/LF line normalization.
* WebSocket action validation and malformed payload rejection.

---

## 📄 License

MIT License. Designed and built by **Takshak Singhania**.
