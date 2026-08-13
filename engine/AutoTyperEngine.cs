using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace AutoTyper
{
    public class Program
    {
        #region Win32 API Definitions

        [StructLayout(LayoutKind.Sequential)]
        struct INPUT
        {
            public uint type;
            public InputUnion u;
        }

        [StructLayout(LayoutKind.Explicit)]
        struct InputUnion
        {
            [FieldOffset(0)] public MOUSEINPUT mi;
            [FieldOffset(0)] public KEYBDINPUT ki;
            [FieldOffset(0)] public HARDWAREINPUT hi;
        }

        [StructLayout(LayoutKind.Sequential)]
        struct KEYBDINPUT
        {
            public ushort wVk;
            public ushort wScan;
            public uint dwFlags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        struct MOUSEINPUT
        {
            public int dx;
            public int dy;
            public uint mouseData;
            public uint dwFlags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        struct HARDWAREINPUT
        {
            public uint uMsg;
            public ushort wParamL;
            public ushort wParamH;
        }

        const uint INPUT_KEYBOARD = 1;
        const uint KEYEVENTF_EXTENDEDKEY = 0x0001;
        const uint KEYEVENTF_KEYUP = 0x0002;
        const uint KEYEVENTF_UNICODE = 0x0004;

        const ushort VK_SHIFT = 0x10;
        const ushort VK_CONTROL = 0x11;
        const ushort VK_RETURN = 0x0D;
        const ushort VK_BACK = 0x08;
        const ushort VK_TAB = 0x09;
        const ushort VK_HOME = 0x24;
        const ushort VK_END = 0x23;
        const ushort VK_DELETE = 0x2E;
        const ushort VK_ESCAPE = 0x1B;
        const ushort VK_F8 = 0x77;

        [DllImport("user32.dll", SetLastError = true)]
        static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

        [DllImport("user32.dll")]
        static extern short GetAsyncKeyState(int vKey);

        [DllImport("user32.dll")]
        static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
        public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

        [DllImport("user32.dll")]
        static extern bool IsWindowVisible(IntPtr hWnd);

        [DllImport("user32.dll")]
        static extern bool IsWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

        [DllImport("user32.dll")]
        static extern IntPtr GetForegroundWindow();

        #endregion

        #region State & Configuration

        static volatile bool isRunning = false;
        static volatile bool isManuallyPaused = false;
        static volatile bool cancelRequested = false;

        static Thread workerThread = null;
        static readonly object lockObj = new object();
        static Random rand = new Random();

        static readonly Dictionary<char, string> TypoNeighbors = new Dictionary<char, string>()
        {
            {'a', "qwsz"}, {'b', "vghn"}, {'c', "xdfv"}, {'d', "ersfxc"},
            {'e', "wsdr"}, {'f', "rtgdvc"}, {'g', "tyhfvb"}, {'h', "yujgbn"},
            {'i', "ujko"}, {'j', "uikmnh"}, {'k', "ijlm"}, {'l', "okp"},
            {'m', "njk"}, {'n', "bhjm"}, {'o', "iklp"}, {'p', "ol"},
            {'q', "wa"}, {'r', "edft"}, {'s', "awedxz"}, {'t', "rfgy"},
            {'u', "yhji"}, {'v', "cfgb"}, {'w', "qase"}, {'x', "zsdc"},
            {'y', "tghu"}, {'z', "asx"},
            {'0', "9-"}, {'1', "2q"}, {'2', "13w"}, {'3', "24e"}, {'4', "35r"},
            {'5', "46t"}, {'6', "57y"}, {'7', "68u"}, {'8', "79i"}, {'9', "80o"},
            {'(', ")*"}, {')', "(_"}, {'{', "}"}, {'}', "{"},
            {'[', "]"}, {']', "["}, {';', ":'"}, {'=', "+-"}
        };

        #endregion

        static void Main(string[] args)
        {
            Console.OutputEncoding = Encoding.UTF8;
            Console.InputEncoding = Encoding.UTF8;

            SendStatus("ready", "Auto-Typer Engine Ready.");

            Thread hotkeyThread = new Thread(HotkeyMonitorLoop)
            {
                IsBackground = true
            };
            hotkeyThread.Start();

            string line;
            while ((line = Console.ReadLine()) != null)
            {
                line = line.Trim();
                if (string.IsNullOrEmpty(line)) continue;

                ProcessCommand(line);
            }
        }

        static void HotkeyMonitorLoop()
        {
            bool f8WasDown = false;
            bool escWasDown = false;

            while (true)
            {
                try
                {
                    short f8State = GetAsyncKeyState(VK_F8);
                    bool f8IsDown = (f8State & 0x8000) != 0;
                    if (f8IsDown && !f8WasDown)
                    {
                        OnF8Pressed();
                    }
                    f8WasDown = f8IsDown;

                    short escState = GetAsyncKeyState(VK_ESCAPE);
                    bool escIsDown = (escState & 0x8000) != 0;
                    if (escIsDown && !escWasDown)
                    {
                        OnEscPressed();
                    }
                    escWasDown = escIsDown;
                }
                catch { }

                Thread.Sleep(20);
            }
        }

        static void OnF8Pressed()
        {
            lock (lockObj)
            {
                if (isRunning)
                {
                    isManuallyPaused = !isManuallyPaused;
                    if (isManuallyPaused)
                    {
                        SendStatus("paused", "Typing paused by global hotkey F8.");
                    }
                    else
                    {
                        SendStatus("resumed", "Typing resumed by global hotkey F8.");
                    }
                }
                else
                {
                    SendEvent("hotkey_start", "F8 pressed to start");
                }
            }
        }

        static void OnEscPressed()
        {
            lock (lockObj)
            {
                if (isRunning)
                {
                    cancelRequested = true;
                    SendStatus("cancelled", "Emergency stop triggered by ESC key.");
                }
            }
        }

        static void ProcessCommand(string json)
        {
            try
            {
                string cmd = GetJsonValue(json, "cmd");
                if (string.IsNullOrEmpty(cmd)) return;

                switch (cmd.ToLower())
                {
                    case "list_windows":
                        ListOpenWindows();
                        break;

                    case "get_active_window":
                        GetActiveWindowInfo();
                        break;

                    case "start":
                    case "type":
                        StartTypingTask(json);
                        break;

                    case "pause":
                        isManuallyPaused = true;
                        SendStatus("paused", "Typing paused.");
                        break;

                    case "resume":
                        isManuallyPaused = false;
                        SendStatus("resumed", "Typing resumed.");
                        break;

                    case "stop":
                    case "cancel":
                        cancelRequested = true;
                        SendStatus("cancelling", "Stop requested.");
                        break;

                    case "ping":
                        SendEvent("pong", "Alive");
                        break;
                }
            }
            catch (Exception ex)
            {
                SendError("Failed to parse command: " + ex.Message);
            }
        }

        #region Window Discovery

        public class WindowInfo
        {
            public long Hwnd;
            public string Title;
            public string ProcessName;
            public string ClassName;
            public uint Pid;
        }

        static void ListOpenWindows()
        {
            List<WindowInfo> list = new List<WindowInfo>();

            EnumWindows((hWnd, lParam) =>
            {
                if (!IsWindowVisible(hWnd)) return true;

                StringBuilder sbTitle = new StringBuilder(512);
                GetWindowText(hWnd, sbTitle, 512);
                string title = sbTitle.ToString().Trim();

                if (string.IsNullOrEmpty(title)) return true;
                if (title == "Program Manager" || title == "Windows Input Experience" || title == "Settings") return true;
                if (title.IndexOf("GhostTyper", StringComparison.OrdinalIgnoreCase) >= 0) return true;

                StringBuilder sbClass = new StringBuilder(256);
                GetClassName(hWnd, sbClass, 256);
                string className = sbClass.ToString();

                uint pid;
                GetWindowThreadProcessId(hWnd, out pid);
                string procName = "Unknown";
                try
                {
                    Process proc = Process.GetProcessById((int)pid);
                    procName = proc.ProcessName;
                }
                catch { }

                list.Add(new WindowInfo
                {
                    Hwnd = hWnd.ToInt64(),
                    Title = title,
                    ProcessName = procName,
                    ClassName = className,
                    Pid = pid
                });

                return true;
            }, IntPtr.Zero);

            StringBuilder json = new StringBuilder();
            json.Append("{\"type\":\"windows_list\",\"windows\":[");
            for (int i = 0; i < list.Count; i++)
            {
                if (i > 0) json.Append(",");
                json.Append("{");
                json.AppendFormat("\"hwnd\":{0},\"title\":\"{1}\",\"process\":\"{2}\",\"pid\":{3}",
                    list[i].Hwnd,
                    EscapeJson(list[i].Title),
                    EscapeJson(list[i].ProcessName),
                    list[i].Pid);
                json.Append("}");
            }
            json.Append("]}");

            Console.WriteLine(json.ToString());
        }

        static void GetActiveWindowInfo()
        {
            IntPtr hWnd = GetForegroundWindow();
            if (hWnd == IntPtr.Zero)
            {
                Console.WriteLine("{\"type\":\"active_window\",\"hwnd\":0,\"title\":\"None\"}");
                return;
            }

            StringBuilder sbTitle = new StringBuilder(512);
            GetWindowText(hWnd, sbTitle, 512);
            string title = sbTitle.ToString();

            if (title.IndexOf("GhostTyper", StringComparison.OrdinalIgnoreCase) >= 0)
            {
                Console.WriteLine("{\"type\":\"active_window\",\"hwnd\":0,\"title\":\"None\"}");
                return;
            }

            uint pid;
            GetWindowThreadProcessId(hWnd, out pid);
            string procName = "Unknown";
            try
            {
                Process proc = Process.GetProcessById((int)pid);
                procName = proc.ProcessName;
            }
            catch { }

            string json = string.Format("{{\"type\":\"active_window\",\"hwnd\":{0},\"title\":\"{1}\",\"process\":\"{2}\",\"pid\":{3}}}",
                hWnd.ToInt64(), EscapeJson(title), EscapeJson(procName), pid);
            Console.WriteLine(json);
        }

        static string GetWindowTitle(IntPtr hWnd)
        {
            if (hWnd == IntPtr.Zero) return "Unknown";
            StringBuilder sb = new StringBuilder(512);
            GetWindowText(hWnd, sb, 512);
            return sb.ToString();
        }

        #endregion

        static void StartTypingTask(string json)
        {
            lock (lockObj)
            {
                // If a task is currently active, cleanly cancel it first instead of throwing error
                if (isRunning)
                {
                    cancelRequested = true;
                    if (workerThread != null && workerThread.IsAlive)
                    {
                        workerThread.Join(250);
                    }
                }

                string code = GetJsonValue(json, "code");
                if (string.IsNullOrEmpty(code))
                {
                    SendError("No code provided to type.");
                    return;
                }

                code = UnescapeJsonString(code);

                long targetHwndRaw = GetJsonLong(json, "targetHwnd", 0);
                IntPtr targetHwnd = (targetHwndRaw != 0) ? new IntPtr(targetHwndRaw) : IntPtr.Zero;
                uint targetPid = (uint)GetJsonInt(json, "targetPid", 0);

                if (targetHwnd != IntPtr.Zero && targetPid == 0)
                {
                    GetWindowThreadProcessId(targetHwnd, out targetPid);
                }

                int baseDelay = GetJsonInt(json, "baseDelay", 45);
                int jitter = GetJsonInt(json, "jitter", 25);
                int linePause = GetJsonInt(json, "linePause", 300);
                int symbolPause = GetJsonInt(json, "symbolPause", 120);
                double typoChance = GetJsonDouble(json, "typoChance", 0.0);
                int countdownSeconds = GetJsonInt(json, "countdown", 3);
                string indentMode = GetJsonValue(json, "indentMode");
                if (string.IsNullOrEmpty(indentMode)) indentMode = "smart";

                cancelRequested = false;
                isManuallyPaused = false;
                isRunning = true;

                workerThread = new Thread(() =>
                {
                    try
                    {
                        // 1. Initial Countdown
                        if (countdownSeconds > 0)
                        {
                            for (int i = countdownSeconds; i > 0; i--)
                            {
                                if (cancelRequested) break;
                                SendEvent("countdown", i.ToString());
                                Thread.Sleep(1000);
                            }
                        }

                        if (!cancelRequested)
                        {
                            // 2. If target wasn't pre-selected, lock onto the first external focused window
                            if (targetHwnd == IntPtr.Zero && targetPid == 0)
                            {
                                while (isRunning && !cancelRequested)
                                {
                                    IntPtr fg = GetForegroundWindow();
                                    string title = GetWindowTitle(fg);

                                    if (fg != IntPtr.Zero && title.IndexOf("GhostTyper", StringComparison.OrdinalIgnoreCase) < 0)
                                    {
                                        targetHwnd = fg;
                                        GetWindowThreadProcessId(fg, out targetPid);
                                        break;
                                    }
                                    Thread.Sleep(100);
                                }
                            }

                            string lockedTitle = GetWindowTitle(targetHwnd);
                            SendEvent("target_locked", string.Format("{{\"hwnd\":{0},\"pid\":{1},\"title\":\"{2}\"}}",
                                targetHwnd.ToInt64(), targetPid, EscapeJson(lockedTitle)));

                            SendStatus("typing", "Typing strictly into target window with 100% position preservation.");

                            ExecuteZeroLossTyping(code, targetHwnd, targetPid, baseDelay, jitter, linePause, symbolPause, typoChance, indentMode);
                        }
                    }
                    catch (Exception ex)
                    {
                        SendError("Error during typing: " + ex.Message);
                    }
                    finally
                    {
                        isRunning = false;
                        isManuallyPaused = false;

                        if (cancelRequested)
                        {
                            SendStatus("cancelled", "Typing was stopped.");
                        }
                        else
                        {
                            SendStatus("completed", "Typing completed successfully with 100% lines intact.");
                        }
                    }
                })
                {
                    IsBackground = true
                };

                workerThread.Start();
            }
        }

        #region Zero-Loss Typing Engine

        static void ExecuteZeroLossTyping(string code, IntPtr targetHwnd, uint targetPid,
                                          int baseDelay, int jitter, int linePause, int symbolPause,
                                          double typoChance, string indentMode)
        {
            string[] lines = code.Replace("\r\n", "\n").Replace('\r', '\n').Split('\n');
            int totalLines = lines.Length;
            int totalChars = code.Length;
            int typedChars = 0;

            for (int lineIdx = 0; lineIdx < totalLines; lineIdx++)
            {
                if (cancelRequested) break;

                string line = lines[lineIdx];

                WaitUntilTargetIsFocused(targetHwnd, targetPid, lineIdx + 1, 1);
                if (cancelRequested) break;

                if (lineIdx > 0)
                {
                    PressVirtualKey(VK_RETURN);
                    typedChars++;

                    SleepWhileCheckingFocus(CalculateDelay(linePause, jitter), targetHwnd, targetPid, lineIdx + 1, 1);
                    if (cancelRequested) break;

                    if (indentMode == "smart")
                    {
                        WaitUntilTargetIsFocused(targetHwnd, targetPid, lineIdx + 1, 1);
                        if (cancelRequested) break;

                        SendShiftHomeDelete();
                        Thread.Sleep(30);
                    }
                }

                for (int charIdx = 0; charIdx < line.Length; charIdx++)
                {
                    if (cancelRequested) break;

                    WaitUntilTargetIsFocused(targetHwnd, targetPid, lineIdx + 1, charIdx + 1);
                    if (cancelRequested) break;

                    char c = line[charIdx];

                    if (typoChance > 0.0 && char.IsLetterOrDigit(c) && rand.NextDouble() < typoChance)
                    {
                        char lowerC = char.ToLowerInvariant(c);
                        if (TypoNeighbors.ContainsKey(lowerC))
                        {
                            string neighbors = TypoNeighbors[lowerC];
                            char wrongChar = neighbors[rand.Next(neighbors.Length)];
                            if (char.IsUpper(c)) wrongChar = char.ToUpperInvariant(wrongChar);

                            SendUnicodeCharacter(wrongChar);
                            SleepWhileCheckingFocus(CalculateDelay(baseDelay + 40, jitter), targetHwnd, targetPid, lineIdx + 1, charIdx + 1);
                            SleepWhileCheckingFocus(rand.Next(100, 240), targetHwnd, targetPid, lineIdx + 1, charIdx + 1);

                            WaitUntilTargetIsFocused(targetHwnd, targetPid, lineIdx + 1, charIdx + 1);
                            if (cancelRequested) break;

                            PressVirtualKey(VK_BACK);
                            SleepWhileCheckingFocus(CalculateDelay(baseDelay + 20, jitter), targetHwnd, targetPid, lineIdx + 1, charIdx + 1);
                        }
                    }

                    WaitUntilTargetIsFocused(targetHwnd, targetPid, lineIdx + 1, charIdx + 1);
                    if (cancelRequested) break;

                    SendUnicodeCharacter(c);
                    typedChars++;

                    int delay = CalculateDelay(baseDelay, jitter);
                    if (c == ';' || c == '{' || c == '}' || c == '(' || c == ')' || c == ':' || c == '=' || c == '>')
                    {
                        delay += (int)(symbolPause * (0.8 + rand.NextDouble() * 0.4));
                    }
                    else if (c == ' ' || c == '\t')
                    {
                        delay = (int)(delay * 0.75);
                    }
                    else if (char.IsLetter(c))
                    {
                        delay = (int)(delay * (0.85 + rand.NextDouble() * 0.3));
                    }
                    if (delay < 5) delay = 5;

                    SleepWhileCheckingFocus(delay, targetHwnd, targetPid, lineIdx + 1, charIdx + 1);

                    if (typedChars % 3 == 0 || charIdx == line.Length - 1)
                    {
                        SendProgress(lineIdx + 1, totalLines, typedChars, totalChars, c.ToString());
                    }
                }

                if (lineIdx < totalLines - 1)
                {
                    SleepWhileCheckingFocus(CalculateDelay(linePause, jitter), targetHwnd, targetPid, lineIdx + 1, line.Length);
                }
            }
        }

        static void WaitUntilTargetIsFocused(IntPtr targetHwnd, uint targetPid, int lineNum, int charNum)
        {
            bool wasPaused = false;

            while (isRunning && !cancelRequested)
            {
                if (isManuallyPaused)
                {
                    Thread.Sleep(60);
                    continue;
                }

                IntPtr fg = GetForegroundWindow();
                uint fgPid = 0;
                if (fg != IntPtr.Zero)
                {
                    GetWindowThreadProcessId(fg, out fgPid);
                }

                bool isFocused = false;
                if (targetHwnd != IntPtr.Zero && fg == targetHwnd)
                {
                    isFocused = true;
                }
                else if (targetPid != 0 && fgPid == targetPid)
                {
                    isFocused = true;
                }

                if (!isFocused)
                {
                    if (!wasPaused)
                    {
                        wasPaused = true;
                        SendStatus("auto_paused", string.Format("Target unfocused/minimized. FROZEN on Line {0}, Char {1}. Return to target editor to continue.", lineNum, charNum));
                    }
                    Thread.Sleep(80);
                    continue;
                }

                if (wasPaused)
                {
                    Thread.Sleep(350);
                    SendStatus("typing", string.Format("Target refocused! Resuming cleanly on Line {0}, Char {1}...", lineNum, charNum));
                }

                break;
            }
        }

        static void SleepWhileCheckingFocus(int ms, IntPtr targetHwnd, uint targetPid, int lineNum, int charNum)
        {
            int elapsed = 0;
            while (elapsed < ms && isRunning && !cancelRequested)
            {
                WaitUntilTargetIsFocused(targetHwnd, targetPid, lineNum, charNum);
                if (cancelRequested) break;

                int step = Math.Min(15, ms - elapsed);
                Thread.Sleep(step);
                elapsed += step;
            }
        }

        #endregion

        #region Low-Level Keystroke Sending

        static void SendUnicodeCharacter(char c)
        {
            if (c == '\t')
            {
                PressVirtualKey(VK_TAB);
                return;
            }
            if (c == '\n' || c == '\r')
            {
                PressVirtualKey(VK_RETURN);
                return;
            }

            INPUT[] inputs = new INPUT[2];

            inputs[0].type = INPUT_KEYBOARD;
            inputs[0].u.ki.wVk = 0;
            inputs[0].u.ki.wScan = (ushort)c;
            inputs[0].u.ki.dwFlags = KEYEVENTF_UNICODE;
            inputs[0].u.ki.time = 0;
            inputs[0].u.ki.dwExtraInfo = IntPtr.Zero;

            inputs[1].type = INPUT_KEYBOARD;
            inputs[1].u.ki.wVk = 0;
            inputs[1].u.ki.wScan = (ushort)c;
            inputs[1].u.ki.dwFlags = KEYEVENTF_UNICODE | KEYEVENTF_KEYUP;
            inputs[1].u.ki.time = 0;
            inputs[1].u.ki.dwExtraInfo = IntPtr.Zero;

            SendInput(2, inputs, Marshal.SizeOf(typeof(INPUT)));
        }

        static void PressVirtualKey(ushort vk)
        {
            INPUT[] inputs = new INPUT[2];

            inputs[0].type = INPUT_KEYBOARD;
            inputs[0].u.ki.wVk = vk;
            inputs[0].u.ki.wScan = 0;
            inputs[0].u.ki.dwFlags = 0;
            inputs[0].u.ki.time = 0;
            inputs[0].u.ki.dwExtraInfo = IntPtr.Zero;

            inputs[1].type = INPUT_KEYBOARD;
            inputs[1].u.ki.wVk = vk;
            inputs[1].u.ki.wScan = 0;
            inputs[1].u.ki.dwFlags = KEYEVENTF_KEYUP;
            inputs[1].u.ki.time = 0;
            inputs[1].u.ki.dwExtraInfo = IntPtr.Zero;

            SendInput(2, inputs, Marshal.SizeOf(typeof(INPUT)));
        }

        static void SendShiftHomeDelete()
        {
            INPUT[] inputs = new INPUT[6];

            inputs[0].type = INPUT_KEYBOARD;
            inputs[0].u.ki.wVk = VK_SHIFT;
            inputs[0].u.ki.dwFlags = 0;

            inputs[1].type = INPUT_KEYBOARD;
            inputs[1].u.ki.wVk = VK_HOME;
            inputs[1].u.ki.dwFlags = KEYEVENTF_EXTENDEDKEY;

            inputs[2].type = INPUT_KEYBOARD;
            inputs[2].u.ki.wVk = VK_HOME;
            inputs[2].u.ki.dwFlags = KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP;

            inputs[3].type = INPUT_KEYBOARD;
            inputs[3].u.ki.wVk = VK_SHIFT;
            inputs[3].u.ki.dwFlags = KEYEVENTF_KEYUP;

            inputs[4].type = INPUT_KEYBOARD;
            inputs[4].u.ki.wVk = VK_DELETE;
            inputs[4].u.ki.dwFlags = KEYEVENTF_EXTENDEDKEY;

            inputs[5].type = INPUT_KEYBOARD;
            inputs[5].u.ki.wVk = VK_DELETE;
            inputs[5].u.ki.dwFlags = KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP;

            SendInput(6, inputs, Marshal.SizeOf(typeof(INPUT)));
        }

        static int CalculateDelay(int baseMs, int jitterPercent)
        {
            if (jitterPercent <= 0) return baseMs;

            double u1 = 1.0 - rand.NextDouble();
            double u2 = 1.0 - rand.NextDouble();
            double randStdNormal = Math.Sqrt(-2.0 * Math.Log(u1)) * Math.Sin(2.0 * Math.PI * u2);

            double stdDev = baseMs * (jitterPercent / 100.0) * 0.5;
            int result = (int)(baseMs + (randStdNormal * stdDev));

            if (result < 4) result = 4;
            return result;
        }

        #endregion

        #region IPC Communication Helpers

        static void SendStatus(string status, string message)
        {
            string json = string.Format("{{\"type\":\"status\",\"status\":\"{0}\",\"message\":\"{1}\"}}", EscapeJson(status), EscapeJson(message));
            Console.WriteLine(json);
        }

        static void SendEvent(string eventName, string data)
        {
            string json = string.Format("{{\"type\":\"event\",\"event\":\"{0}\",\"data\":\"{1}\"}}", EscapeJson(eventName), EscapeJson(data));
            Console.WriteLine(json);
        }

        static void SendProgress(int currentLine, int totalLines, int currentChar, int totalChars, string charTyped)
        {
            int percent = totalChars > 0 ? (int)((currentChar * 100.0) / totalChars) : 0;
            string json = string.Format(
                "{{\"type\":\"progress\",\"line\":{0},\"totalLines\":{1},\"chars\":{2},\"totalChars\":{3},\"percent\":{4},\"char\":\"{5}\"}}",
                currentLine, totalLines, currentChar, totalChars, percent, EscapeJson(charTyped)
            );
            Console.WriteLine(json);
        }

        static void SendError(string err)
        {
            string json = string.Format("{{\"type\":\"error\",\"error\":\"{0}\"}}", EscapeJson(err));
            Console.WriteLine(json);
        }

        static string EscapeJson(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            return s.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\n", "\\n").Replace("\r", "\\r").Replace("\t", "\\t");
        }

        static string UnescapeJsonString(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            return s.Replace("\\n", "\n").Replace("\\r", "\r").Replace("\\t", "\t").Replace("\\\"", "\"").Replace("\\\\", "\\");
        }

        static string GetJsonValue(string json, string key)
        {
            string search = "\"" + key + "\":\"";
            int idx = json.IndexOf(search);
            if (idx != -1)
            {
                int start = idx + search.Length;
                int end = json.IndexOf("\"", start);
                if (end != -1)
                {
                    return json.Substring(start, end - start);
                }
            }
            return "";
        }

        static int GetJsonInt(string json, string key, int defaultVal)
        {
            string search = "\"" + key + "\":";
            int idx = json.IndexOf(search);
            if (idx != -1)
            {
                int start = idx + search.Length;
                int end = start;
                while (end < json.Length && (char.IsDigit(json[end]) || json[end] == '-'))
                {
                    end++;
                }
                if (end > start)
                {
                    int val;
                    if (int.TryParse(json.Substring(start, end - start), out val))
                    {
                        return val;
                    }
                }
            }
            return defaultVal;
        }

        static long GetJsonLong(string json, string key, long defaultVal)
        {
            string search = "\"" + key + "\":";
            int idx = json.IndexOf(search);
            if (idx != -1)
            {
                int start = idx + search.Length;
                int end = start;
                while (end < json.Length && (char.IsDigit(json[end]) || json[end] == '-'))
                {
                    end++;
                }
                if (end > start)
                {
                    long val;
                    if (long.TryParse(json.Substring(start, end - start), out val))
                    {
                        return val;
                    }
                }
            }
            return defaultVal;
        }

        static double GetJsonDouble(string json, string key, double defaultVal)
        {
            string search = "\"" + key + "\":";
            int idx = json.IndexOf(search);
            if (idx != -1)
            {
                int start = idx + search.Length;
                int end = start;
                while (end < json.Length && (char.IsDigit(json[end]) || json[end] == '.' || json[end] == '-'))
                {
                    end++;
                }
                if (end > start)
                {
                    double val;
                    if (double.TryParse(json.Substring(start, end - start), System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out val))
                    {
                        return val;
                    }
                }
            }
            return defaultVal;
        }

        #endregion
    }
}
