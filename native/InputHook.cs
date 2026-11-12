// InputHook — low-level Windows keyboard + wheel hook.
// Emits newline-delimited ASCII to stdout so the Electron parent can react
// to typing and scrolling that happen in OTHER applications.
//
//   READY            both hooks installed
//   K <vk> <1|0>     key down / key up  (vk = virtual key code)
//   W <delta>        mouse wheel (delta > 0 up / < 0 down)
//   ERR <message>    fatal problem
//
// Hook callbacks always chain with CallNextHookEx so normal input is untouched.

using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;

internal static class InputHook
{
    private const int WH_KEYBOARD_LL = 13;
    private const int WH_MOUSE_LL = 14;

    private const int WM_KEYDOWN = 0x0100;
    private const int WM_KEYUP = 0x0101;
    private const int WM_SYSKEYDOWN = 0x0104;
    private const int WM_SYSKEYUP = 0x0105;
    private const int WM_MOUSEWHEEL = 0x020A;
    private const int WM_QUIT = 0x0012;
    private const int WM_APP_EXIT = 0x8001;

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT { public int x; public int y; }

    [StructLayout(LayoutKind.Sequential)]
    private struct KBDLLHOOKSTRUCT
    {
        public uint vkCode;
        public uint scanCode;
        public uint flags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MSLLHOOKSTRUCT
    {
        public POINT pt;
        public uint mouseData;
        public uint flags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MSG
    {
        public IntPtr hwnd;
        public uint message;
        public IntPtr wParam;
        public IntPtr lParam;
        public uint time;
        public POINT pt;
    }

    private delegate IntPtr HookProc(int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SetWindowsHookEx(int idHook, HookProc lpfn, IntPtr hMod, uint dwThreadId);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll")]
    private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern int GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);

    [DllImport("user32.dll")]
    private static extern bool TranslateMessage(ref MSG lpMsg);

    [DllImport("user32.dll")]
    private static extern IntPtr DispatchMessage(ref MSG lpMsg);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto)]
    private static extern IntPtr GetModuleHandle(string lpModuleName);

    [DllImport("user32.dll")]
    private static extern bool PostThreadMessage(uint idThread, uint msg, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentThreadId();

    // Keep delegates alive for the lifetime of the process.
    private static HookProc _kbProc;
    private static HookProc _msProc;
    private static IntPtr _kbHook = IntPtr.Zero;
    private static IntPtr _msHook = IntPtr.Zero;
    private static uint _threadId;

    private static readonly object WriteLock = new object();

    private static void Emit(string line)
    {
        lock (WriteLock)
        {
            try
            {
                Console.Out.Write(line);
                Console.Out.Write('\n');
                Console.Out.Flush();
            }
            catch
            {
                // Parent is gone — nothing useful left to do.
                PostThreadMessage(_threadId, WM_APP_EXIT, IntPtr.Zero, IntPtr.Zero);
            }
        }
    }

    private static IntPtr KeyboardProc(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0)
        {
            int msg = wParam.ToInt32();
            if (msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN || msg == WM_KEYUP || msg == WM_SYSKEYUP)
            {
                KBDLLHOOKSTRUCT data = Marshal.PtrToStructure<KBDLLHOOKSTRUCT>(lParam);
                bool down = msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN;
                Emit("K " + data.vkCode + " " + (down ? "1" : "0"));
            }
        }
        return CallNextHookEx(_kbHook, nCode, wParam, lParam);
    }

    private static IntPtr MouseProc(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0 && wParam.ToInt32() == WM_MOUSEWHEEL)
        {
            MSLLHOOKSTRUCT data = Marshal.PtrToStructure<MSLLHOOKSTRUCT>(lParam);
            short delta = (short)((data.mouseData >> 16) & 0xFFFF);
            if (delta != 0) Emit("W " + delta);
        }
        return CallNextHookEx(_msHook, nCode, wParam, lParam);
    }

    private static void WatchParent()
    {
        try
        {
            while (Console.In.ReadLine() != null) { }
        }
        catch { }
        PostThreadMessage(_threadId, WM_APP_EXIT, IntPtr.Zero, IntPtr.Zero);
    }

    [STAThread]
    private static int Main()
    {
        _threadId = GetCurrentThreadId();

        IntPtr module = GetModuleHandle(null);
        _kbProc = KeyboardProc;
        _msProc = MouseProc;

        _kbHook = SetWindowsHookEx(WH_KEYBOARD_LL, _kbProc, module, 0);
        if (_kbHook == IntPtr.Zero)
        {
            Emit("ERR keyboard hook failed: " + Marshal.GetLastWin32Error());
            return 1;
        }

        _msHook = SetWindowsHookEx(WH_MOUSE_LL, _msProc, module, 0);
        if (_msHook == IntPtr.Zero)
        {
            Emit("ERR mouse hook failed: " + Marshal.GetLastWin32Error());
            return 1;
        }

        Thread watcher = new Thread(WatchParent) { IsBackground = true };
        watcher.Start();

        Emit("READY");

        MSG msg;
        while (true)
        {
            int result = GetMessage(out msg, IntPtr.Zero, 0, 0);
            if (result <= 0) break;
            if (msg.message == WM_APP_EXIT) break;
            TranslateMessage(ref msg);
            DispatchMessage(ref msg);
        }

        if (_kbHook != IntPtr.Zero) UnhookWindowsHookEx(_kbHook);
        if (_msHook != IntPtr.Zero) UnhookWindowsHookEx(_msHook);
        return 0;
    }
}
