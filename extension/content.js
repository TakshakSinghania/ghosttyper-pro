/**
 * GhostTyper Pro - Universal Code Editor Adapter & Unthrottled Background Typing Engine
 * Supports: Monaco (LeetCode), CodeMirror 5 & 6 (CodeChef, HackerRank, GFG), Ace (HackerEarth, OnlineGDB), Textareas
 */

(function() {
    // Ignore GhostTyper dashboard page itself
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || document.title.includes('GhostTyper')) {
        return;
    }

    if (window.__ghostTyperUniversalEngine) return;
    window.__ghostTyperUniversalEngine = true;

    console.log('%c[GhostTyper Pro]%c Universal Background Typing Engine Active.', 'color: #38bdf8; font-weight: bold;', 'color: #94a3b8;');

    // On-screen HUD indicator
    let badgeEl = null;
    function createBadge() {
        if (badgeEl || document.getElementById('ghosttyper-ext-badge')) return;
        badgeEl = document.createElement('div');
        badgeEl.id = 'ghosttyper-ext-badge';
        badgeEl.innerHTML = `
            <div style="position: fixed; bottom: 18px; right: 18px; z-index: 2147483647; background: rgba(15, 23, 42, 0.94); border: 1px solid rgba(56, 189, 248, 0.5); backdrop-filter: blur(12px); padding: 8px 14px; border-radius: 10px; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 12px; display: flex; align-items: center; gap: 8px; box-shadow: 0 8px 30px rgba(0,0,0,0.5); pointer-events: none; transition: all 0.3s ease;">
                <span id="ghosttyper-dot" style="width: 8px; height: 8px; border-radius: 50%; background: #34d399; box-shadow: 0 0 10px #34d399;"></span>
                <span id="ghosttyper-text">GhostTyper: Connected</span>
            </div>
        `;
        document.body.appendChild(badgeEl);
    }

    function updateBadge(text, color) {
        createBadge();
        const t = document.getElementById('ghosttyper-text');
        const d = document.getElementById('ghosttyper-dot');
        if (t && d) {
            t.textContent = text;
            d.style.background = color;
            d.style.boxShadow = `0 0 10px ${color}`;
        }
    }

    // Unthrottled Background Timer using Web Worker
    let workerTimer = null;
    function createUnthrottledTimer() {
        const blob = new Blob([`
            let timer = null;
            self.onmessage = function(e) {
                if (e.data.cmd === 'start') {
                    if (timer) clearTimeout(timer);
                    timer = setTimeout(() => {
                        self.postMessage('tick');
                    }, e.data.delay);
                } else if (e.data.cmd === 'stop') {
                    if (timer) clearTimeout(timer);
                }
            };
        `], { type: 'application/javascript' });
        return new Worker(URL.createObjectURL(blob));
    }

    try {
        workerTimer = createUnthrottledTimer();
    } catch (e) {
        console.warn('[GhostTyper] Web Worker fallback to standard timer');
    }

    function backgroundSleep(ms) {
        return new Promise((resolve) => {
            if (workerTimer) {
                const handler = (e) => {
                    if (e.data === 'tick') {
                        workerTimer.removeEventListener('message', handler);
                        resolve();
                    }
                };
                workerTimer.addEventListener('message', handler);
                workerTimer.postMessage({ cmd: 'start', delay: ms });
            } else {
                setTimeout(resolve, ms);
            }
        });
    }

    const wsUrl = 'ws://localhost:5050';
    let ws = null;
    let isTyping = false;
    let cancelRequested = false;
    let isPaused = false;

    function connect() {
        try {
            ws = new WebSocket(wsUrl);

            ws.onopen = () => {
                createBadge();
                const editorInfo = getActiveCodeEditor();
                const editorType = editorInfo ? editorInfo.type : 'detected';
                updateBadge(`GhostTyper: Ready (${editorType})`, '#34d399');
                ws.send(JSON.stringify({
                    cmd: 'agent_registered',
                    url: window.location.href,
                    title: document.title || window.location.hostname
                }));
            };

            ws.onmessage = (e) => {
                try {
                    const msg = JSON.parse(e.data);
                    if (msg.cmd === 'start_tab_typing') {
                        startTyping(msg);
                    } else if (msg.cmd === 'pause') {
                        isPaused = true;
                        updateBadge('GhostTyper: Paused', '#fbbf24');
                    } else if (msg.cmd === 'resume') {
                        isPaused = false;
                        updateBadge('GhostTyper: Typing in background...', '#38bdf8');
                    } else if (msg.cmd === 'stop') {
                        cancelRequested = true;
                        updateBadge('GhostTyper: Stopped', '#f43f5e');
                    }
                } catch (err) {
                    console.error('[GhostTyper Parse Error]:', err);
                }
            };

            ws.onclose = () => {
                updateBadge('GhostTyper: Disconnected (reconnecting...)', '#94a3b8');
                setTimeout(connect, 3000);
            };

            ws.onerror = () => {};
        } catch (e) {
            setTimeout(connect, 3000);
        }
    }

    /**
     * Finds and binds to the exact editor instance on the page
     */
    function getActiveCodeEditor() {
        // 1. Monaco Editor (LeetCode, VS Code Web)
        try {
            if (window.monaco && window.monaco.editor) {
                const editors = window.monaco.editor.getEditors ? window.monaco.editor.getEditors() : [];
                if (editors && editors.length > 0) {
                    const ed = editors[0];
                    const model = ed.getModel();
                    if (model) {
                        return {
                            type: 'Monaco',
                            set: (text) => {
                                model.setValue(text);
                                try {
                                    const lines = text.split('\n');
                                    const line = lines.length;
                                    const col = lines[line - 1].length + 1;
                                    ed.setPosition({ lineNumber: line, column: col });
                                    if (ed.revealPosition) ed.revealPosition({ lineNumber: line, column: col });
                                } catch (e) {}
                            }
                        };
                    }
                }
                const models = window.monaco.editor.getModels ? window.monaco.editor.getModels() : [];
                if (models && models.length > 0) {
                    return {
                        type: 'Monaco Model',
                        set: (text) => models[0].setValue(text)
                    };
                }
            }
        } catch (e) {}

        // 2. CodeMirror 5 (CodeChef, HackerRank, GeeksForGeeks, Spoj)
        try {
            const cmEl = document.querySelector('.CodeMirror');
            if (cmEl && cmEl.CodeMirror) {
                const cm = cmEl.CodeMirror;
                return {
                    type: 'CodeMirror 5',
                    set: (text) => {
                        cm.setValue(text);
                        try {
                            const lines = text.split('\n');
                            const line = lines.length - 1;
                            const ch = lines[line].length;
                            cm.setCursor({ line: line, ch: ch });
                        } catch (e) {}
                    }
                };
            }
        } catch (e) {}

        // 3. CodeMirror 6 (Modern LeetCode, CodeChef new UI, Replit)
        try {
            const cm6El = document.querySelector('.cm-editor');
            if (cm6El && cm6El.cmView && cm6El.cmView.view) {
                const view = cm6El.cmView.view;
                return {
                    type: 'CodeMirror 6',
                    set: (text) => {
                        view.dispatch({
                            changes: { from: 0, to: view.state.doc.length, insert: text },
                            selection: { anchor: text.length }
                        });
                    }
                };
            }
        } catch (e) {}

        // 4. Ace Editor (OnlineGDB, HackerEarth)
        try {
            const aceEl = document.querySelector('.ace_editor');
            if (aceEl && window.ace && window.ace.edit) {
                const aceEditor = window.ace.edit(aceEl);
                return {
                    type: 'Ace',
                    set: (text) => aceEditor.setValue(text, 1)
                };
            }
        } catch (e) {}

        // 5. Standard Real Visible Textarea (NOT .inputarea proxy)
        const realTextareas = Array.from(document.querySelectorAll('textarea:not(.inputarea)'))
            .filter(ta => ta.offsetParent !== null || ta.offsetWidth > 50);

        if (realTextareas.length > 0) {
            const ta = realTextareas[0];
            return {
                type: 'Textarea',
                set: (text) => {
                    ta.value = text;
                    ta.dispatchEvent(new Event('input', { bubbles: true }));
                    ta.dispatchEvent(new Event('change', { bubbles: true }));
                }
            };
        }

        // 6. ContentEditable Container
        const editable = document.querySelector('[contenteditable="true"]');
        if (editable) {
            return {
                type: 'ContentEditable',
                set: (text) => {
                    editable.innerText = text;
                    editable.dispatchEvent(new Event('input', { bubbles: true }));
                }
            };
        }

        return null;
    }

    async function startTyping(config) {
        if (isTyping) return;
        isTyping = true;
        cancelRequested = false;
        isPaused = false;

        const editor = getActiveCodeEditor();
        console.log('[GhostTyper] Active editor adapter:', editor ? editor.type : 'None found');

        updateBadge(`GhostTyper: Typing in background (${editor ? editor.type : 'Auto'})...`, '#38bdf8');

        const { code, baseDelay = 35, jitter = 20, linePause = 180 } = config;
        const totalChars = code.length;
        const totalLines = code.split('\n').length;

        for (let charCount = 1; charCount <= totalChars; charCount++) {
            if (cancelRequested) break;

            while (isPaused && !cancelRequested) {
                await backgroundSleep(100);
            }
            if (cancelRequested) break;

            const currentPrefix = code.substring(0, charCount);
            const lastChar = code[charCount - 1];

            // Apply exact prefix to editor directly (100% zero staircase, zero duplicate brackets)
            const currentEditor = editor || getActiveCodeEditor();
            if (currentEditor) {
                currentEditor.set(currentPrefix);
            }

            // Authentic human timing
            let delay = calculateDelay(baseDelay, jitter);
            if (lastChar === '\n') {
                delay = calculateDelay(linePause, jitter);
            } else if (';{}():=>'.includes(lastChar)) {
                delay += Math.round(baseDelay * 1.2);
            } else if (lastChar === ' ' || lastChar === '\t') {
                delay = Math.round(delay * 0.7);
            }

            await backgroundSleep(delay);

            if (charCount % 4 === 0 || charCount === totalChars) {
                const currentLine = currentPrefix.split('\n').length;
                const percent = Math.round((charCount * 100) / totalChars);
                if (ws && ws.readyState === WebSocket.OPEN) {
                    ws.send(JSON.stringify({
                        type: 'progress',
                        line: currentLine,
                        totalLines: totalLines,
                        chars: charCount,
                        totalChars: totalChars,
                        percent: percent,
                        char: lastChar
                    }));
                }
            }
        }

        isTyping = false;
        if (cancelRequested) {
            updateBadge('GhostTyper: Stopped', '#f43f5e');
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'status', status: 'cancelled', message: 'Typing was stopped.' }));
            }
        } else {
            updateBadge('GhostTyper: Completed 100%', '#34d399');
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'status', status: 'completed', message: 'Background typing completed successfully!' }));
            }
        }
    }

    function calculateDelay(base, jitterPercent) {
        if (jitterPercent <= 0) return base;
        const u1 = 1.0 - Math.random();
        const u2 = 1.0 - Math.random();
        const stdNormal = Math.sqrt(-2.0 * Math.log(u1)) * Math.sin(2.0 * Math.PI * u2);
        const stdDev = base * (jitterPercent / 100.0) * 0.5;
        const result = Math.round(base + (stdNormal * stdDev));
        return Math.max(result, 4);
    }

    // Connect immediately
    connect();
})();
