# GhostTyper Pro 🚀

**GhostTyper Pro** is an autonomous, zero-focus background keystroke synthesizer. It is designed to emulate human keystroke patterns, delivering a continuous payload of code directly into desktop applications or background browser tabs—without stealing focus from your current window. 

Perfect for streaming code into environments like LeetCode, HackerRank, CodeChef, or VS Code while you comfortably read documentation or browse elsewhere. Built with a precision CAD/Industrial Drafting interface.

---

## ⚠️ Important Usage Tip
> **For Browser Tabs:** Chrome and Edge aggressively pause JavaScript in background tabs to save battery. For 100% error-free background typing, **drag the target tab (e.g., LeetCode) into a completely separate browser window**, and leave that window open behind your main window. As long as the window is not minimized, the browser will not freeze the background execution.

---

## 🛠️ Prerequisites

To run this tool locally, you need the following installed on your machine:
1. **[Node.js](https://nodejs.org/en/download/)** (LTS version recommended).
2. **Windows OS** (The underlying keystroke engine relies on Windows API C# binaries).

---

## 📥 Installation

Because this tool interacts deeply with your OS (to simulate hardware-level keystrokes), it cannot be hosted purely on the web. You must download and run it locally:

1. **Download the Repository**
   - Click the green `<> Code` button at the top of this repository and select **Download ZIP**, then extract it. 
   - *Or clone it via git:* `git clone https://github.com/your-username/ghosttyper-pro.git`
   
2. **Run the Server**
   - Open the folder where you extracted the project.
   - Double-click the **`start.bat`** file.
   - This will launch the Node WebSocket Server and the C# Engine, then automatically open `http://localhost:5050` in your browser.

---

## 🔌 Installing the Browser Extension (Required for Tab Dispatch)

To type directly into browser tabs (like CodeChef, LeetCode, HackerRank), you need to load the provided Chrome Extension:

1. Open your Chromium-based browser (Chrome, Edge, Brave).
2. Go to `chrome://extensions/` in your URL bar.
3. In the top right corner, turn on **Developer mode**.
4. Click the **Load unpacked** button in the top left.
5. Select the **`extension`** folder located inside this project's directory.
6. Make sure the extension is turned ON.

*(Alternative: You can also use the Bookmarklet provided inside the GhostTyper dashboard by dragging it to your bookmarks bar).*

---

## 🚀 How to Use (Dispatching Code)

### Target 1: Browser Tabs (100% Background)
1. Open your target coding platform in a **separate browser window** (see the tip at the top).
2. The extension will automatically detect supported code editors (Monaco, CodeMirror, Ace, Textareas).
3. On the GhostTyper dashboard (`localhost:5050`), look at the **DISPATCH DESTINATION** dropdown. Your connected tab should appear automatically with a green circle (e.g., `[TAB] 🟢 LeetCode`).
4. Select the tab from the dropdown.
5. Paste your code into the Source Buffer, select your preferred Cadence profile (Stealth, Natural, Turbo), and click **INITIATE_DISPATCH**.

### Target 2: Desktop Applications (VS Code, Notepad, Dev-C++)
1. On the GhostTyper dashboard, select **SCANNING FOR TARGETS...** to see a list of open windows. 
2. Click **LOCK_TARGET (4S)**. You will have exactly 4 seconds.
3. Quickly click on your target application (e.g., VS Code) and make sure the cursor is blinking exactly where you want the code to be typed.
4. The dashboard will beep and lock onto that window (e.g., `[PID:1020] main.cpp - VS Code`).
5. Paste your code, select your Cadence, and click **INITIATE_DISPATCH**.

---

## ⌨️ Global Hotkeys
- **F8**: Pause / Resume typing (works globally).
- **ESC**: Emergency instant abort (halts the engine immediately).

---

## ⚙️ How it Works
- **Node.js (`server.js`)**: Acts as the central nervous system, routing websocket messages between the dashboard, the browser extension, and the C# desktop engine.
- **Chrome Extension (`content.js`)**: Communicates with the tab's internal code editor instance (Monaco/CodeMirror), bypassing standard DOM restrictions to inject text efficiently.
- **C# Engine (`AutoTyperEngine.exe`)**: Handles OS-level window focusing, character-by-character unmanaged keystroke synthesis (`SendInput`), and focus-locking.

---
*Developed with a strict CAD-blueprint aesthetic. Zero generic AI templates used.*
