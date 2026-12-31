# GhostTyper Pro - Autonomous Background Keystroke Synthesizer

```text
 ██████╗ ██╗  ██╗ ██████╗ ███████╗████████╗████████╗██╗   ██╗██████╗ ███████╗██████╗ 
██╔════╝ ██║  ██║██╔═══██╗██╔════╝╚══██╔══╝╚══██╔══╝╚██╗ ██╔╝██╔══██╗██╔════╝██╔══██╗
██║  ███╗███████║██║   ██║███████╗   ██║      ██║    ╚████╔╝ ██████╔╝█████╗  ██████╔╝
██║   ██║██╔══██║██║   ██║╚════██║   ██║      ██║     ╚██╔╝  ██╔═══╝ ██╔══╝  ██╔══██╗
╚██████╔╝██║  ██║╚██████╔╝███████║   ██║      ██║      ██║   ██║     ███████╗██║  ██║
 ╚═════╝ ╚═╝  ╚═╝ ╚═════╝ ╚══════╝   ╚═╝      ╚═╝      ╚═╝   ╚═╝     ╚══════╝╚═╝  ╚═╝
```

[![Node.js Version](https://img.shields.io/badge/Node.js-v18+-green.svg)](https://nodejs.org/)
[![Chrome Extension](https://img.shields.io/badge/Chrome_Extension-Manifest_V3-4285F4.svg?logo=googlechrome)](https://developer.chrome.com/docs/extensions/)
[![C# Win32](https://img.shields.io/badge/C%23-Win32_API-239120.svg?logo=csharp)](https://docs.microsoft.com/en-us/dotnet/csharp/)
[![WebSocket](https://img.shields.io/badge/Protocol-WebSockets-010101.svg?logo=socketdotio)](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
[![Tests](https://img.shields.io/badge/Tests-5_Passing-brightgreen.svg)](https://jestjs.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> [!IMPORTANT]
> **DEVELOPER AUTOMATION & SYSTEM SYNTHESIS**  
> **GhostTyper Pro** is an autonomous, zero-focus background keystroke synthesizer and productivity tool. It emulates natural human typing patterns (speed variance, cadence curves, typo-correction delays) to stream formatted code directly into background browser tabs (Monaco, CodeMirror, Ace) or desktop IDEs (VS Code, Notepad, Dev-C++) without stealing window focus or touching the system clipboard.

---

## Table of Contents

- [Overview](#overview)
- [System Architecture](#system-architecture)
- [Tech Stack](#tech-stack)
- [Core Engineering Components](#core-engineering-components)
  - [1. CAD Blueprint Console](#1-cad-blueprint-console)
  - [2. Node.js WebSocket Hub](#2-nodejs-websocket-hub)
  - [3. Chrome Extension Tab Dispatcher](#3-chrome-extension-tab-dispatcher)
  - [4. Native C# Win32 Keystroke Engine](#4-native-c-win32-keystroke-engine)
- [Cadence Profiles & Timing Curves](#cadence-profiles--timing-curves)
- [Prerequisites & OS Requirements](#prerequisites--os-requirements)
- [Installation & Setup](#installation--setup)
- [Extension Installation (Tab Dispatch)](#extension-installation-tab-dispatch)
- [Global Hotkeys & Emergency Controls](#global-hotkeys--emergency-controls)
- [Automated Testing](#automated-testing)
- [License](#license)

---

## Overview

Unlike standard clipboard automation or macro tools that hijack user focus, **GhostTyper Pro** was engineered from the ground up to solve the **background execution problem**:
- **Zero Clipboard Footprint**: Synthesizes unmanaged character-by-character input streams; your clipboard remains completely untouched.
- **Background Browser Tab Streaming**: Injects text directly into browser editor models (Monaco on LeetCode/HackerRank, CodeMirror on CodeChef) through a Chrome Manifest V3 content bridge.
- **Hardware-Level Desktop Dispatch**: Connects directly to Windows `User32.dll` to synthesize unmanaged hardware scan codes via `SendInput`.
- **Natural Human Cadence Modeling**: Prevents automated pattern detection using randomized keystroke intervals, micro-bursts, and organic hesitation pauses.

---

## System Architecture

```text
+-----------------------------------------------------------------------------------+
|                            CAD BLUEPRINT CONSOLE                                  |
|                        (HTML5 / Canvas / JavaScript)                              |
|                                                                                   |
|  - Source Buffer & Syntax Highlighter        - Cadence Selector (Stealth/Turbo)   |
|  - Active Tab & Window Process Inspector     - Real-Time WebSocket Client         |
+--------------------------------------+--------------------------------------------+
                                       |
                             (WebSocket: Port 5050)
                                       |
                                       v
+-----------------------------------------------------------------------------------+
|                        CENTRAL ROUTING SERVER (Node.js)                           |
|                                                                                   |
|  - Full-Duplex WebSocket Protocol Hub       - Subprocess Life-Cycle Manager       |
|  - Connected Tab Pool Registry               - Buffer Normalizer & Protocol Bridge |
+------------------------+-----------------------------------+----------------------+
                         |                                   |
           (Internal WebSocket Frame)               (Standard Input Pipe)
                         |                                   |
                         v                                   v
+-----------------------------------+     +-----------------------------------------+
|     CHROME EXTENSION (MV3)        |     |     NATIVE C# WIN32 ENGINE              |
|                                   |     |                                         |
|  - Monaco / CodeMirror Hook       |     |  - Win32 User32.dll SendInput           |
|  - DOM Event Synthesizer          |     |  - Target Window Thread Attachment      |
|  - 100% Background Execution      |     |  - Global Keyboard Hook (F8, ESC)       |
+-----------------------------------+     +-----------------------------------------+
```

---

## Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend Console** | HTML5, CSS3, Vanilla JS, Canvas | High-density CAD-style drafting dashboard |
| **Routing Server** | Node.js, Express, `ws` WebSockets | Message orchestration and child-process management |
| **Browser Extension** | Chrome Manifest V3, Content Scripts | Editor model hooks for Monaco, CodeMirror & Ace |
| **Native Engine** | C# (.NET Framework / Win32 API) | Unmanaged `SendInput`, `AttachThreadInput`, global hotkeys |
| **Testing** | Jest | Unit test suite for cadence math and protocol validation |

---

## Core Engineering Components

### 1. CAD Blueprint Console
Provides a drafting-table terminal UI built with dark glassmorphism, glowing telemetry accents, and real-time input metrics:
- **Source Buffer**: Formatted code staging area with real-time character and line counters.
- **Destination Matrix**: Live dropdown populated with registered background browser tabs and scanned desktop application window handles (`HWND`).

### 2. Node.js WebSocket Hub
The central orchestrator in `server.js` maintains persistent full-duplex WebSocket connections with both the web console and connected browser tabs:
- Binds to `http://localhost:5050`.
- Takes commands only from the console opened at `http://localhost:<port>` or `http://127.0.0.1:<port>`. Browser tabs can only register, receive typing tasks and report progress.
- Automatically compiles and spawns `AutoTyperEngine.exe` on startup.
- Normalizes cross-platform line breaks (`\r\n` $\rightarrow$ `\n`).

### 3. Chrome Extension Tab Dispatcher
Operates via Manifest V3 content scripts (`content.js`):
- Dynamically detects embedded code editors (`window.monaco`, `CodeMirror`, `ace`).
- Injects character payloads directly into the editor's active TextModel rather than spamming browser DOM focus events.
- Operates reliably even when the tab is running in a background window.

### 4. Native C# Win32 Keystroke Engine
Compiled via `csc.exe` (`AutoTyperEngine.cs`):
- Uses Windows `User32.dll` unmanaged exports: `SendInput`, `SetForegroundWindow`, `AttachThreadInput`.
- Implements low-level keyboard hooks (`SetWindowsHookEx`) to listen for global hotkey overrides.

---

## Cadence Profiles & Timing Curves

| Cadence Mode | Base Interval | Random Variance | Pause Chance | Typical Use Case |
|---|---|---|---|---|
| **`STEALTH`** | $80\text{ ms}$ | $+0\text{ to }60\text{ ms}$ | $5\%$ ($300\text{–}600\text{ms}$) | Anti-detection on live coding platforms |
| **`NATURAL`** | $30\text{ ms}$ | $+0\text{ to }40\text{ ms}$ | $2\%$ ($150\text{–}350\text{ms}$) | Realistic human typing speed |
| **`TURBO`** | $5\text{ ms}$ | $+0\text{ to }10\text{ ms}$ | $0\%$ | Ultra-fast synthetic code streaming |

---

## Prerequisites & OS Requirements

1. **Operating System**: Windows 10 / Windows 11 (required for the C# Win32 native engine).
2. **Node.js**: v18.0.0+ or v20.0.0+ installed.
3. **Browser**: Any Chromium-based browser (Google Chrome, Microsoft Edge, Brave).

---

## Installation & Setup

### 1. Clone the Repository
```bash
git clone https://github.com/TakshakSinghania/ghosttyper-pro.git
cd ghosttyper-pro
```

### 2. Install Dependencies & Run Tests
```bash
npm install
npm test          # Runs automated test suite (12 tests)
```

### 3. Start the Server
```bash
npm start
# OR double-click start.bat
```
*Automatically launches the backend server and opens `http://localhost:5050` in your default browser.*

---

## Extension Installation (Tab Dispatch)

To stream code directly into browser tabs (LeetCode, HackerRank, CodeChef):

1. Open your browser and navigate to `chrome://extensions/`.
2. Toggle on **Developer mode** (top-right switch).
3. Click **Load unpacked** and select the `extension/` directory inside this project.
4. Open the target tab in a separate browser window and select it from the GhostTyper dashboard.

---

## Global Hotkeys & Emergency Controls

| Key | Action | Behavior |
|:---:|---|---|
| **`F8`** | **Pause / Resume** | Instantly suspends the keystroke stream; pressing again resumes from current character |
| **`ESC`** | **Emergency Abort** | Immediately terminates the native typing process and resets the buffer |

---

## Automated Testing

```bash
npm test
```

Executes 12 tests validating:
* **Cadence Delay Distribution**: Verifies calculated delay ranges for Stealth, Natural, and Turbo modes.
* **Line Normalization**: Tests sanitization of Windows CRLF to LF line breaks.
* **Protocol Validation**: Validates well-formed WebSocket action messages and rejects malformed inputs.
* **Command Access**: Starts the server with a stand-in engine and checks that only the console can control it.

---

## 📄 License

MIT License. Designed and built by **Takshak Singhania**.
