const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
const script = `
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class WindowHit {
  [StructLayout(LayoutKind.Sequential)]
  public struct Point { public int X, Y; }
  [DllImport("user32.dll")]
  public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
  [DllImport("user32.dll", SetLastError=true)]
  public static extern bool ClientToScreen(IntPtr window, ref Point point);
  [DllImport("user32.dll", SetLastError=true)]
  public static extern IntPtr SendMessageTimeoutW(IntPtr window, uint message,
    UIntPtr wParam, IntPtr lParam, uint flags, uint timeout, out UIntPtr result);
}
'@
[void][WindowHit]::SetThreadDpiAwarenessContext([IntPtr](-4))
while ($null -ne ($line = [Console]::ReadLine())) {
$query = ConvertFrom-Json $line
$win = [IntPtr]([Int64]$query.hwnd)
$hits = foreach ($item in $query.points) {
  $point = New-Object WindowHit+Point
  $point.X = $item.x
  $point.Y = $item.y
  if (-not [WindowHit]::ClientToScreen($win, [ref]$point)) { throw 'ClientToScreen failed' }
  $xy = [IntPtr](($point.X -band 65535) -bor (($point.Y -band 65535) -shl 16))
  $hit = [UIntPtr]::Zero
  if ([WindowHit]::SendMessageTimeoutW($win, 0x84, [UIntPtr]::Zero, $xy, 2, 2000, [ref]$hit) -eq [IntPtr]::Zero) {
    throw 'WM_NCHITTEST timed out or failed'
  }
  [int]$hit.ToUInt32()
}
[Console]::WriteLine((ConvertTo-Json -Compress -InputObject @($hits)))
}
`;

// Keep one helper per test window: compiling the native declarations per click
// is expensive under load. Reading stdin also makes it exit if Electron exits.
const helpers = new WeakMap();
function startHelper(win) {
  const child = spawn('powershell.exe', [
    '-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')
  ], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  const lines = createInterface({ input: child.stdout });
  let stderr = '';
  let failure;
  let pending;
  child.stderr.setEncoding('utf8').on('data', text => { stderr = (stderr + text).slice(-2500); });
  function fail(error) {
    failure = error;
    if (pending) pending.reject(error);
  }
  child.on('error', fail);
  child.stdin.on('error', fail);
  child.on('close', (code, signal) => fail(new Error('Windows hit-test helper exited (' + (signal || code) + '). ' + stderr.trim())));
  lines.on('line', line => {
    if (!pending) return;
    try { pending.resolve(JSON.parse(line)); } catch (error) { fail(error); }
  });
  win.once('closed', () => child.stdin.end());
  return async (hwnd, points) => {
    if (failure) throw failure;
    if (pending) throw new Error('Concurrent native hit-test request');
    let timer;
    try {
      return await new Promise((resolve, reject) => {
        pending = {resolve, reject};
        timer = setTimeout(() => {
          fail(new Error('Windows hit-test helper timed out. ' + stderr.trim()));
          child.kill();
        }, 45000);
        child.stdin.write(JSON.stringify({hwnd, points}) + '\n');
      });
    } finally {
      clearTimeout(timer);
      pending = null;
    }
  };
}

// Query the actual top-level HWND without moving the cursor or activating the window.
module.exports = async function windowHits(win, points) {
  if (process.platform !== 'win32') throw new Error('WM_NCHITTEST requires Windows');
  if (!points.length) return [];
  const handle = win.getNativeWindowHandle();
  const hwnd = handle.length === 8 ? handle.readBigUInt64LE() : handle.readUInt32LE();
  const scale = await win.webContents.executeJavaScript('window.devicePixelRatio');
  const physical = points.map(({ x, y }) => ({ x: Math.round(x * scale), y: Math.round(y * scale) }));
  // Electron's main thread must be free to respond to the cross-process window message.
  if (!helpers.has(win)) helpers.set(win, startHelper(win));
  return helpers.get(win)(String(hwnd), physical);
};
