const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const { spawn, execSync } = require('child_process');
const fs = require('fs');

const PORT = process.env.PORT || 5050;
const ENGINE_EXE = path.join(__dirname, 'engine', 'AutoTyperEngine.exe');
const BUILD_BAT = path.join(__dirname, 'engine', 'build.bat');

// Ensure C# engine binary is compiled
if (!fs.existsSync(ENGINE_EXE)) {
    console.log('[INFO] AutoTyperEngine.exe not found. Compiling now...');
    try {
        execSync(`"${BUILD_BAT}"`, { stdio: 'inherit' });
    } catch (err) {
        console.error('[ERROR] Failed to compile C# engine:', err.message);
    }
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

let engineProcess = null;
const registeredTabs = new Map(); // id -> { ws, title, url }
let tabCounter = 1;

function startEngine() {
    if (engineProcess) {
        try { engineProcess.kill(); } catch (e) { }
    }

    console.log('[INFO] Spawning AutoTyperEngine process...');
    engineProcess = spawn(ENGINE_EXE, [], {
        stdio: ['pipe', 'pipe', 'pipe']
    });

    let buffer = '';

    engineProcess.stdout.on('data', (data) => {
        buffer += data.toString('utf8');
        const lines = buffer.split('\n');
        buffer = lines.pop(); // Keep incomplete line

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
                const parsed = JSON.parse(trimmed);
                broadcast(parsed);
            } catch (e) {
                console.log('[ENGINE LOG]:', trimmed);
            }
        }
    });

    engineProcess.stderr.on('data', (data) => {
        console.error('[ENGINE STDERR]:', data.toString());
        broadcast({ type: 'error', error: data.toString() });
    });

    engineProcess.on('exit', (code) => {
        console.log(`[INFO] AutoTyperEngine exited with code ${code}.`);
        broadcast({ type: 'status', status: 'engine_stopped', message: `Engine process exited (code ${code})` });
        engineProcess = null;
    });

    engineProcess.on('error', (err) => {
        console.error('[ENGINE ERROR]:', err.message);
        broadcast({ type: 'error', error: err.message });
    });
}

function sendToEngine(jsonPayload) {
    if (!engineProcess) {
        startEngine();
    }
    try {
        const line = JSON.stringify(jsonPayload) + '\n';
        engineProcess.stdin.write(line);
    } catch (err) {
        console.error('[ERROR] Failed to write to engine:', err.message);
        broadcast({ type: 'error', error: 'Failed to communicate with typing engine: ' + err.message });
    }
}

function broadcast(data) {
    const msg = JSON.stringify(data);
    wss.clients.forEach((client) => {
        if (client.isDashboard && client.readyState === WebSocket.OPEN) {
            client.send(msg);
        }
    });
}

function broadcastTabsList() {
    const tabs = [];
    registeredTabs.forEach((val, key) => {
        tabs.push({ id: key, title: val.title, url: val.url });
    });
    broadcast({ type: 'registered_tabs', tabs: tabs });
}

// Browsers let any website open a socket to localhost, and the extension connects with the
// origin of the page it runs in. So only the dashboard's own origin may give commands.
function isDashboardOrigin(origin, port) {
    return ['localhost', '127.0.0.1'].some((host) => new URL(`http://${host}:${port}`).origin === origin);
}

wss.on('connection', (ws, req) => {
    console.log('[WS] Client connected.');
    ws.isDashboard = isDashboardOrigin(req.headers.origin, req.socket.localPort);
    ws.send(JSON.stringify({ type: 'status', status: 'connected', message: 'Connected to GhostTyper Server.' }));
    broadcastTabsList();

    let clientTabId = null;

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);

            if (data.cmd === 'agent_registered') {
                clientTabId = `tab_${tabCounter++}`;
                registeredTabs.set(clientTabId, { ws: ws, title: data.title, url: data.url });
                console.log(`[WS] In-Tab Agent registered: ${clientTabId} - ${data.title}`);
                broadcastTabsList();
            } else if (data.cmd && !ws.isDashboard) {
                console.warn(`[WS] Ignored a command from ${req.headers.origin}: only the dashboard can send commands.`);
            } else if (data.cmd === 'start_tab_typing' || (data.cmd === 'start' && data.targetTabId)) {
                const targetTab = registeredTabs.get(data.targetTabId);
                if (targetTab && targetTab.ws.readyState === WebSocket.OPEN) {
                    console.log(`[WS] Routing typing task to background browser tab: ${data.targetTabId}`);
                    targetTab.ws.send(JSON.stringify({
                        cmd: 'start_tab_typing',
                        code: data.code,
                        baseDelay: data.baseDelay,
                        jitter: data.jitter,
                        linePause: data.linePause,
                        typoChance: data.typoChance
                    }));
                } else {
                    ws.send(JSON.stringify({ type: 'error', error: 'Selected browser tab is no longer connected.' }));
                }
            } else if (data.cmd === 'pause' || data.cmd === 'resume' || data.cmd === 'stop') {
                registeredTabs.forEach((val) => {
                    if (val.ws.readyState === WebSocket.OPEN) {
                        val.ws.send(JSON.stringify({ cmd: data.cmd }));
                    }
                });
                sendToEngine(data);
            } else if (data.cmd) {
                sendToEngine(data);
            } else if (data.type === 'progress' || data.type === 'status') {
                // Relay progress from agent to the dashboard
                broadcast(data);
            }
        } catch (err) {
            console.error('[WS ERROR] Invalid JSON message received:', err.message);
        }
    });

    ws.on('close', () => {
        console.log('[WS] Client disconnected.');
        if (clientTabId) {
            registeredTabs.delete(clientTabId);
            broadcastTabsList();
        }
    });
});

// REST endpoint for status check
app.get('/api/status', (req, res) => {
    res.json({
        engineRunning: !!engineProcess,
        port: PORT,
        connectedTabs: registeredTabs.size
    });
});

// Cleanup on exit
process.on('SIGINT', () => {
    if (engineProcess) {
        try { engineProcess.kill(); } catch (e) {}
    }
    process.exit(0);
});

process.on('SIGTERM', () => {
    if (engineProcess) {
        try { engineProcess.kill(); } catch (e) {}
    }
    process.exit(0);
});

function startServer(portToTry) {
    server.listen(portToTry, () => {
        console.log(`====================================================`);
        console.log(`🚀 GhostTyper Pro Auto-Typer is Running!`);
        console.log(`🌐 Dashboard: http://localhost:${portToTry}`);
        console.log(`⌨️  Global Hotkeys:`);
        console.log(`   [F8]  - Start / Pause / Resume`);
        console.log(`   [ESC] - Emergency Instant Stop`);
        console.log(`====================================================`);
    }).on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.log(`[INFO] Port ${portToTry} is in use. Trying port ${portToTry + 1}...`);
            startServer(portToTry + 1);
        } else {
            console.error('[SERVER ERROR]:', err);
        }
    });
}

// Start engine and server
startEngine();
startServer(PORT);

module.exports = server;
