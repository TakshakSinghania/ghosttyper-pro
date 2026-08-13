/**
 * GHOSTTYPER PRO — CAD Dispatch Console Controller
 */

const SAMPLE_SNIPPETS = {
    cpp_dijkstra: `#include <iostream>
#include <vector>
#include <queue>

using namespace std;

typedef pair<int, int> pii;

// Dijkstra Shortest Path Algorithm
void dijkstra(int src, int V, vector<vector<pii>>& adj) {
    priority_queue<pii, vector<pii>, greater<pii>> pq;
    vector<int> dist(V, 1e9);

    dist[src] = 0;
    pq.push({0, src});

    while (!pq.empty()) {
        int u = pq.top().second;
        int d = pq.top().first;
        pq.pop();

        if (d > dist[u]) continue;

        for (auto& edge : adj[u]) {
            int v = edge.first;
            int weight = edge.second;

            if (dist[u] + weight < dist[v]) {
                dist[v] = dist[u] + weight;
                pq.push({dist[v], v});
            }
        }
    }
}`,

    python_lru: `class DNode:
    def __init__(self, key=0, val=0):
        self.key = key
        self.val = val
        self.prev = None
        self.next = None

class LRUCache:
    def __init__(self, capacity: int):
        self.cap = capacity
        self.cache = {}
        self.head = DNode()
        self.tail = DNode()
        self.head.next = self.tail
        self.tail.prev = self.head

    def _remove(self, node: DNode):
        prev_node = node.prev
        next_node = node.next
        prev_node.next = next_node
        next_node.prev = prev_node

    def _add_to_head(self, node: DNode):
        node.next = self.head.next
        node.prev = self.head
        self.head.next.prev = node
        self.head.next = node

    def get(self, key: int) -> int:
        if key in self.cache:
            node = self.cache[key]
            self._remove(node)
            self._add_to_head(node)
            return node.val
        return -1

    def put(self, key: int, value: int) -> None:
        if key in self.cache:
            node = self.cache[key]
            node.val = value
            self._remove(node)
            self._add_to_head(node)
        else:
            if len(self.cache) >= self.cap:
                lru = self.tail.prev
                self._remove(lru)
                del self.cache[lru.key]
            new_node = DNode(key, value)
            self.cache[key] = new_node
            self._add_to_head(new_node)`
};

const PRESETS = {
    stealth: { delay: 45, jitter: 30, linePause: 350, countdown: 3 },
    natural: { delay: 24, jitter: 20, linePause: 200, countdown: 3 },
    careful: { delay: 65, jitter: 35, linePause: 550, countdown: 3 },
    turbo: { delay: 10, jitter: 8, linePause: 80, countdown: 3 }
};

class CADConsoleController {
    constructor() {
        this.ws = null;
        this.currentState = 'idle';
        this.activePreset = 'stealth';
        this.audioCtx = null;
        this.windowsList = [];
        this.connectedTabs = [];
        this.selectedTargetType = 'desktop';
        this.selectedHwnd = 0;
        this.selectedTabId = null;
        this.focusLockTimer = null;

        // Punch-card visualizer state
        this.canvas = document.getElementById('punchCanvas');
        this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
        this.punchHistory = []; // { x, y, intensity }
        this.playheadX = 0;
        this.lastCharTimestamp = performance.now();
        this.wpmReadout = document.getElementById('oscRateDisplay');

        this.initDOMElements();
        this.bindEvents();
        this.initAudioContext();
        this.initPunchCardVisualizer();
        this.connectWebSocket();
        this.applyPreset('stealth');
        this.updateStats();
    }

    initDOMElements() {
        this.engineStatusBadge = document.getElementById('engineStatusBadge');
        this.engineStatusText = document.getElementById('engineStatusText');
        this.runStateBadge = document.getElementById('runStateBadge');

        this.codeEditor = document.getElementById('codeEditor');
        this.lineNumbers = document.getElementById('lineNumbers');
        this.sampleSnippetSelect = document.getElementById('sampleSnippetSelect');
        this.formatIndentBtn = document.getElementById('formatIndentBtn');
        this.clearCodeBtn = document.getElementById('clearCodeBtn');

        this.statLines = document.getElementById('statLines');
        this.statChars = document.getElementById('statChars');
        this.statEstTime = document.getElementById('statEstTime');
        this.audioFeedbackToggle = document.getElementById('audioFeedbackToggle');
        this.testSandbox = document.getElementById('testSandbox');

        this.windowSelect = document.getElementById('windowSelect');
        this.refreshWindowsBtn = document.getElementById('refreshWindowsBtn');
        this.pickActiveWindowBtn = document.getElementById('pickActiveWindowBtn');

        this.progressPercent = document.getElementById('progressPercent');
        this.progressLine = document.getElementById('progressLine');
        this.progressChars = document.getElementById('progressChars');
        this.progressBarFill = document.getElementById('progressBarFill');
        this.countdownBanner = document.getElementById('countdownBanner');
        this.countdownNumber = document.getElementById('countdownNumber');

        this.startBtn = document.getElementById('startBtn');
        this.pauseBtn = document.getElementById('pauseBtn');
        this.stopBtn = document.getElementById('stopBtn');

        this.presetCards = document.querySelectorAll('.profile-card');
        this.speedSlider = document.getElementById('speedSlider');
        this.speedVal = document.getElementById('speedVal');
        this.jitterSlider = document.getElementById('jitterSlider');
        this.jitterVal = document.getElementById('jitterVal');
        this.linePauseSlider = document.getElementById('linePauseSlider');
        this.linePauseVal = document.getElementById('linePauseVal');
        this.countdownSelect = document.getElementById('countdownSelect');
        this.countdownVal = document.getElementById('countdownVal');
    }

    bindEvents() {
        this.codeEditor.addEventListener('input', () => {
            this.updateLineNumbers();
            this.updateStats();
        });
        this.codeEditor.addEventListener('scroll', () => {
            this.lineNumbers.scrollTop = this.codeEditor.scrollTop;
        });

        this.sampleSnippetSelect.addEventListener('change', (e) => {
            const val = e.target.value;
            if (val && SAMPLE_SNIPPETS[val]) {
                this.codeEditor.value = SAMPLE_SNIPPETS[val];
                this.updateLineNumbers();
                this.updateStats();
            }
        });

        this.formatIndentBtn.addEventListener('click', () => this.formatIndentation());
        this.clearCodeBtn.addEventListener('click', () => {
            this.codeEditor.value = '';
            this.updateLineNumbers();
            this.updateStats();
        });

        this.refreshWindowsBtn.addEventListener('click', () => this.fetchWindowsList());
        this.windowSelect.addEventListener('change', () => {
            const val = this.windowSelect.value;
            if (val.startsWith('tab:')) {
                this.selectedTargetType = 'tab';
                this.selectedTabId = val.replace('tab:', '');
                this.selectedHwnd = 0;
            } else if (val === '0') {
                this.selectedTargetType = 'desktop';
                this.selectedHwnd = 0;
                this.selectedTabId = null;
            } else {
                this.selectedTargetType = 'desktop';
                this.selectedHwnd = parseInt(val, 10) || 0;
                this.selectedTabId = null;
            }
        });
        this.pickActiveWindowBtn.addEventListener('click', () => this.startFocusLockCountdown());

        this.startBtn.addEventListener('click', () => this.startTyping());
        this.pauseBtn.addEventListener('click', () => this.togglePause());
        this.stopBtn.addEventListener('click', () => this.stopTyping());

        this.presetCards.forEach(card => {
            card.addEventListener('click', () => {
                const presetKey = card.getAttribute('data-preset');
                this.applyPreset(presetKey);
            });
        });

        this.speedSlider.addEventListener('input', () => {
            const ms = parseInt(this.speedSlider.value, 10);
            this.speedVal.textContent = `${ms}`;
            this.clearActivePresetHighlight();
            this.updateStats();
        });

        this.jitterSlider.addEventListener('input', () => {
            this.jitterVal.textContent = `${this.jitterSlider.value}`;
            this.clearActivePresetHighlight();
        });

        this.linePauseSlider.addEventListener('input', () => {
            this.linePauseVal.textContent = `${this.linePauseSlider.value}`;
            this.clearActivePresetHighlight();
        });

        this.countdownSelect.addEventListener('change', () => {
            const sec = this.countdownSelect.value;
            this.countdownVal.textContent = sec === "0" ? "0s" : `${sec}s`;
        });

        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && (this.currentState === 'typing' || this.currentState === 'auto_paused')) {
                this.stopTyping();
            }
        });
    }

    // CAD Punch-Card Visualizer
    initPunchCardVisualizer() {
        if (!this.canvas || !this.ctx) return;

        const render = () => {
            const width = this.canvas.width;
            const height = this.canvas.height;
            const ctx = this.ctx;

            // Clear Background
            ctx.fillStyle = '#f4f5f8';
            ctx.fillRect(0, 0, width, height);

            // Draw Millimeter Grid
            ctx.strokeStyle = '#c2c7d0';
            ctx.lineWidth = 1;
            const gridSpacing = 8;
            
            ctx.beginPath();
            for (let x = 0; x < width; x += gridSpacing) {
                ctx.moveTo(x, 0);
                ctx.lineTo(x, height);
            }
            for (let y = 0; y < height; y += gridSpacing) {
                ctx.moveTo(0, y);
                ctx.lineTo(width, y);
            }
            ctx.stroke();

            // Draw Stamped Blocks
            ctx.fillStyle = '#1d2128';
            const blockW = 6;
            const blockH = 6;
            for (let i = 0; i < this.punchHistory.length; i++) {
                const p = this.punchHistory[i];
                // Fading effect
                ctx.globalAlpha = p.alpha;
                ctx.fillRect(p.x - blockW/2, p.y - blockH/2, blockW, blockH);
                p.alpha -= 0.005; // Fade out slowly
            }
            ctx.globalAlpha = 1.0;

            // Remove faded blocks
            this.punchHistory = this.punchHistory.filter(p => p.alpha > 0);

            // Draw Playhead
            if (this.currentState === 'typing') {
                this.playheadX += 2.5;
                if (this.playheadX > width) {
                    this.playheadX = 0;
                    this.punchHistory = []; // clear row
                }

                ctx.fillStyle = '#0044b2'; // Cobalt
                ctx.fillRect(this.playheadX - 2, 0, 4, height);
            }

            requestAnimationFrame(render);
        };

        requestAnimationFrame(render);
    }

    pushMechanicalStrike() {
        if (!this.canvas) return;

        // Add a block to the punch history at the playhead
        const height = this.canvas.height;
        // Random Y position snapped to grid
        const gridSpacing = 8;
        const rowCount = Math.floor(height / gridSpacing);
        const randomRow = Math.floor(Math.random() * rowCount);
        const y = randomRow * gridSpacing + (gridSpacing / 2);

        this.punchHistory.push({
            x: this.playheadX,
            y: y,
            alpha: 1.0
        });

        // WPM Logic
        const now = performance.now();
        const diff = now - this.lastCharTimestamp;
        this.lastCharTimestamp = now;

        if (diff > 0 && diff < 2000) {
            const wpm = Math.min(300, Math.round(12000 / (diff * 5 + 10)));
            if (this.wpmReadout) {
                this.wpmReadout.textContent = `${wpm} WPM`;
            }
        }
    }

    connectWebSocket() {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}`;

        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
            this.setEngineStatus('ready', 'SYSTEM READY');
            this.fetchWindowsList();
        };

        this.ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                this.handleServerMessage(data);
            } catch (err) {
                console.error('[WS Parse Error]:', err);
            }
        };

        this.ws.onclose = () => {
            this.setEngineStatus('stopped', 'CONNECTION LOST');
            setTimeout(() => this.connectWebSocket(), 2000);
        };
    }

    handleServerMessage(msg) {
        if (!msg) return;

        switch (msg.type) {
            case 'windows_list':
                this.windowsList = msg.windows || [];
                this.renderCombinedDestinationList();
                break;

            case 'registered_tabs':
                this.connectedTabs = msg.tabs || [];
                this.renderCombinedDestinationList();
                break;

            case 'active_window':
                this.handleActiveWindowLocked(msg);
                break;

            case 'status':
                this.handleStatusChange(msg.status, msg.message);
                break;

            case 'event':
                if (msg.event === 'countdown') {
                    this.showCountdown(msg.data);
                } else if (msg.event === 'hotkey_start') {
                    if (this.currentState === 'idle') this.startTyping();
                } else if (msg.event === 'target_locked') {
                    try {
                        const d = JSON.parse(msg.data);
                        if (d && d.title) {
                            this.setEngineStatus('typing', `LOCKED: ${d.title.substring(0, 24)}`);
                        }
                    } catch(e){}
                }
                break;

            case 'progress':
                this.updateProgress(msg);
                break;

            case 'error':
                console.warn('[Engine Notification]:', msg.error);
                this.setEngineStatus('stopped', msg.error);
                break;
        }
    }

    fetchWindowsList() {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ cmd: 'list_windows' }));
        }
    }

    renderCombinedDestinationList() {
        this.windowSelect.innerHTML = '';

        const defaultOpt = document.createElement('option');
        defaultOpt.value = '0';
        defaultOpt.textContent = '-- SELECT TARGET --';
        this.windowSelect.appendChild(defaultOpt);

        let autoSelected = false;

        if (this.connectedTabs && this.connectedTabs.length > 0) {
            const tabGroup = document.createElement('optgroup');
            tabGroup.label = 'BROWSER TABS (DIRECT PIPE)';
            this.connectedTabs.forEach((t, idx) => {
                const opt = document.createElement('option');
                opt.value = `tab:${t.id}`;
                opt.textContent = `[TAB] ${t.title.substring(0, 48)}`;

                if (this.selectedTargetType === 'tab' && this.selectedTabId === t.id) {
                    opt.selected = true;
                    autoSelected = true;
                } else if (!autoSelected && (!this.selectedTabId || idx === 0)) {
                    opt.selected = true;
                    this.selectedTargetType = 'tab';
                    this.selectedTabId = t.id;
                    autoSelected = true;
                }
                tabGroup.appendChild(opt);
            });
            this.windowSelect.appendChild(tabGroup);
        }

        if (this.windowsList && this.windowsList.length > 0) {
            const winGroup = document.createElement('optgroup');
            winGroup.label = 'OS PROCESSES';
            this.windowsList.forEach(w => {
                const opt = document.createElement('option');
                opt.value = w.hwnd.toString();
                opt.textContent = `[PID:${w.hwnd}] ${w.title.substring(0, 48)}`;

                if (!autoSelected && this.selectedTargetType === 'desktop' && this.selectedHwnd === w.hwnd) {
                    opt.selected = true;
                }
                winGroup.appendChild(opt);
            });
            this.windowSelect.appendChild(winGroup);
        }
    }

    startFocusLockCountdown() {
        let count = 4;
        this.pickActiveWindowBtn.disabled = true;
        this.pickActiveWindowBtn.textContent = `LOCKING (${count}S)`;

        if (this.focusLockTimer) clearInterval(this.focusLockTimer);

        this.focusLockTimer = setInterval(() => {
            count--;
            if (count > 0) {
                this.pickActiveWindowBtn.textContent = `LOCKING (${count}S)`;
                this.playTone(600, 0.08);
            } else {
                clearInterval(this.focusLockTimer);
                this.pickActiveWindowBtn.textContent = 'LOCKING...';
                if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                    this.ws.send(JSON.stringify({ cmd: 'get_active_window' }));
                }
            }
        }, 1000);
    }

    handleActiveWindowLocked(winData) {
        this.pickActiveWindowBtn.disabled = false;
        this.pickActiveWindowBtn.textContent = `LOCK_TARGET (4S)`;

        if (winData && winData.hwnd && winData.hwnd !== 0) {
            this.selectedTargetType = 'desktop';
            this.selectedHwnd = winData.hwnd;
            this.fetchWindowsList();
            this.playTone(880, 0.15);
        }
    }

    handleStatusChange(status, message) {
        switch (status) {
            case 'typing':
                this.currentState = 'typing';
                this.countdownBanner.classList.add('hidden');
                this.setEngineStatus('typing', 'DISPATCHING');
                this.runStateBadge.textContent = 'TRANSMITTING';
                this.runStateBadge.className = 'run-state-indicator active';
                
                this.startBtn.disabled = true;
                this.pauseBtn.disabled = false;
                this.stopBtn.disabled = false;
                break;

            case 'auto_paused':
                this.currentState = 'auto_paused';
                this.setEngineStatus('auto_paused', 'BUFFER FROZEN');
                this.runStateBadge.textContent = 'AUTO-PAUSED';
                this.runStateBadge.className = 'run-state-indicator paused';
                break;

            case 'paused':
                this.currentState = 'paused';
                this.setEngineStatus('paused', 'PAUSED');
                this.runStateBadge.textContent = 'PAUSED';
                this.runStateBadge.className = 'run-state-indicator paused';
                break;

            case 'resumed':
                this.currentState = 'typing';
                this.setEngineStatus('typing', 'DISPATCHING');
                this.runStateBadge.textContent = 'TRANSMITTING';
                this.runStateBadge.className = 'run-state-indicator active';
                break;

            case 'completed':
                this.setEngineStatus('ready', 'COMPLETED 100%');
                this.setIdleState();
                this.playTone(880, 0.2);
                break;

            case 'cancelled':
                this.setEngineStatus('stopped', 'ABORTED');
                this.setIdleState();
                break;

            case 'ready':
                this.setEngineStatus('ready', 'SYSTEM READY');
                break;
        }
    }

    updateProgress(data) {
        const { line, totalLines, chars, totalChars, percent } = data;

        this.progressPercent.textContent = `${percent}%`;
        this.progressLine.textContent = `${line} / ${totalLines}`;
        this.progressChars.textContent = `${chars} / ${totalChars}`;
        this.progressBarFill.style.width = `${percent}%`;

        // Mechanical punch block
        this.pushMechanicalStrike();

        if (this.audioFeedbackToggle.checked) {
            this.playClickSound();
        }
    }

    showCountdown(num) {
        this.currentState = 'countdown';
        this.countdownBanner.classList.remove('hidden');
        this.countdownNumber.textContent = num;
        this.setEngineStatus('typing', `ARMING ${num}S`);

        this.startBtn.disabled = true;
        this.pauseBtn.disabled = true;
        this.stopBtn.disabled = false;

        this.playTone(520, 0.08);
    }

    startTyping() {
        const code = this.codeEditor.value;
        if (!code || !code.trim()) {
            alert('BUFFER EMPTY. INSERT PAYLOAD.');
            return;
        }

        const baseDelay = parseInt(this.speedSlider.value, 10);
        const jitter = parseInt(this.jitterSlider.value, 10);
        const linePause = parseInt(this.linePauseSlider.value, 10);
        const countdown = parseInt(this.countdownSelect.value, 10);

        if (this.selectedTargetType === 'tab' && this.selectedTabId) {
            const payload = {
                cmd: 'start_tab_typing',
                targetTabId: this.selectedTabId,
                code: code,
                baseDelay: baseDelay,
                jitter: jitter,
                linePause: linePause
            };
            this.ws.send(JSON.stringify(payload));
            this.currentState = 'typing';
            this.setEngineStatus('typing', 'DISPATCHING');
            this.runStateBadge.textContent = 'TRANSMITTING';
            this.runStateBadge.className = 'run-state-indicator active';
            
            this.startBtn.disabled = true;
            this.pauseBtn.disabled = false;
            this.stopBtn.disabled = false;
            return;
        }

        const payload = {
            cmd: 'start',
            code: code,
            targetHwnd: this.selectedHwnd || 0,
            baseDelay: baseDelay,
            jitter: jitter,
            linePause: linePause,
            symbolPause: Math.round(baseDelay * 2.2),
            countdown: countdown,
            indentMode: 'smart'
        };

        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(payload));
        }
    }

    togglePause() {
        if (this.currentState === 'typing' || this.currentState === 'auto_paused') {
            this.ws.send(JSON.stringify({ cmd: 'pause' }));
        } else if (this.currentState === 'paused') {
            this.ws.send(JSON.stringify({ cmd: 'resume' }));
        }
    }

    stopTyping() {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ cmd: 'stop' }));
        }
        this.setIdleState();
    }

    setIdleState() {
        this.currentState = 'idle';
        this.countdownBanner.classList.add('hidden');
        this.runStateBadge.textContent = 'HALTED';
        this.runStateBadge.className = 'run-state-indicator';
        this.startBtn.disabled = false;
        this.pauseBtn.disabled = true;
        this.stopBtn.disabled = true;
        this.playheadX = 0;
        this.punchHistory = [];
        if (this.wpmReadout) {
            this.wpmReadout.textContent = `0 WPM`;
        }
    }

    setEngineStatus(type, text) {
        this.engineStatusText.textContent = text;
        this.engineStatusBadge.className = `status-indicator ${type}`;
    }

    applyPreset(presetKey) {
        const p = PRESETS[presetKey];
        if (!p) return;

        this.activePreset = presetKey;
        this.speedSlider.value = p.delay;
        this.speedVal.textContent = p.delay;

        this.jitterSlider.value = p.jitter;
        this.jitterVal.textContent = p.jitter;

        this.linePauseSlider.value = p.linePause;
        this.linePauseVal.textContent = p.linePause;

        this.countdownSelect.value = p.countdown;
        this.countdownVal.textContent = p.countdown === 0 ? "0s" : `${p.countdown}s`;

        this.presetCards.forEach(card => {
            if (card.getAttribute('data-preset') === presetKey) {
                card.classList.add('active');
            } else {
                card.classList.remove('active');
            }
        });

        this.updateStats();
    }

    clearActivePresetHighlight() {
        this.presetCards.forEach(card => card.classList.remove('active'));
    }

    formatIndentation() {
        const code = this.codeEditor.value;
        if (!code) return;

        const formatted = code
            .split('\n')
            .map(line => line.replace(/\t/g, '    ').replace(/\s+$/, ''))
            .join('\n');

        this.codeEditor.value = formatted;
        this.updateLineNumbers();
        this.updateStats();
    }

    updateLineNumbers() {
        const lines = this.codeEditor.value.split('\n').length;
        const numbers = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
        this.lineNumbers.textContent = numbers || '1';
    }

    updateStats() {
        const text = this.codeEditor.value;
        const lines = text ? text.split('\n').length : 0;
        const chars = text.length;

        this.statLines.textContent = lines;
        this.statChars.textContent = chars;

        const baseMs = parseInt(this.speedSlider.value, 10);
        const linePauseMs = parseInt(this.linePauseSlider.value, 10);
        const estTotalMs = (chars * baseMs) + (lines * linePauseMs);
        const estSec = Math.round(estTotalMs / 1000);

        if (estSec < 60) {
            this.statEstTime.textContent = `${estSec}s`;
        } else {
            const mins = Math.floor(estSec / 60);
            const remainderSec = estSec % 60;
            this.statEstTime.textContent = `${mins}m ${remainderSec}s`;
        }
    }

    initAudioContext() {
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.audioCtx = new AudioContext();
        } catch (e) {}
    }

    playClickSound() {
        if (!this.audioCtx) return;
        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
        try {
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();

            // More mechanical, lower pitch, short duration
            osc.frequency.setValueAtTime(400 + Math.random() * 50, this.audioCtx.currentTime);
            osc.type = 'square';

            gain.gain.setValueAtTime(0.015, this.audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.02);

            osc.connect(gain);
            gain.connect(this.audioCtx.destination);

            osc.start();
            osc.stop(this.audioCtx.currentTime + 0.02);
        } catch (e) {}
    }

    playTone(freq, duration) {
        if (!this.audioCtx) return;
        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
        try {
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();

            osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime);
            osc.type = 'sine';

            gain.gain.setValueAtTime(0.1, this.audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);

            osc.connect(gain);
            gain.connect(this.audioCtx.destination);

            osc.start();
            osc.stop(this.audioCtx.currentTime + duration);
        } catch (e) {}
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.ghostTyper = new CADConsoleController();
});
