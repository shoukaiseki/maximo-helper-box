import { Router } from 'express';
import { execFile } from 'child_process';
import { writeFileSync, unlinkSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

export const browseRouter = Router();

/**
 * 弹 OpenFileDialog 选择器, 支持两种模式:
 *   mode=dir  : 选目录(进入目录后点"打开", 返回目录路径)
 *   mode=file : 选单个文件(返回完整文件路径)
 * 关键: 创建置顶隐藏窗口作为 ShowDialog 的父句柄, 否则对话框会被浏览器挡住(浏览器是前台窗口)。
 */
const PS_SCRIPT = `
param([string]$Mode = 'dir')
# 强制中文 UI(必须在 Add-Type System.Windows.Forms 之前设置才生效)
[System.Threading.Thread]::CurrentThread.CurrentCulture = New-Object System.Globalization.CultureInfo('zh-CN')
[System.Threading.Thread]::CurrentThread.CurrentUICulture = New-Object System.Globalization.CultureInfo('zh-CN')

# 强制 DPI 感知, 避免模糊(系统 DPI 缩放 125%/150% 时 WinForms 默认按 100% 渲染导致模糊)
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class DpiHelper {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
'@
[DpiHelper]::SetProcessDPIAware() | Out-Null

Add-Type -AssemblyName System.Windows.Forms
# 创建置顶隐藏父窗口, 让对话框弹到最前面(不被浏览器挡住)
$parent = New-Object System.Windows.Forms.Form
$parent.TopMost = $true
$parent.ShowInTaskbar = $false
$parent.WindowState = 'Minimized'
$parent.Show()
$parent.Activate()
$parent.TopMost = $true  # Activate 后重新置顶

$d = New-Object System.Windows.Forms.OpenFileDialog
$d.ValidateNames = $false
if ($Mode -eq 'dir') {
  $d.CheckFileExists = $false
  $d.CheckPathExists = $true
  $d.FileName = '选择此目录'
  $d.Title = '进入目标目录后点击[打开]选择该目录'
} else {
  $d.CheckFileExists = $true
  $d.CheckPathExists = $true
  $d.Title = '选择要导入的文件'
}
$result = $d.ShowDialog($parent)
Write-Output ("DEBUG: ShowDialog=" + $result + " FileName=" + $d.FileName)
$parent.Close()
if ($result -eq [System.Windows.Forms.DialogResult]::OK) {
  if ($Mode -eq 'dir') {
    Write-Output ([System.IO.Path]::GetDirectoryName($d.FileName))
  } else {
    Write-Output $d.FileName
  }
}
`;

/**
 * POST /api/browse/dir?mode=dir
 * POST /api/browse/dir?mode=file
 * body: { mode: 'dir' | 'file' }
 */
browseRouter.post('/dir', (req, res) => {
  if (process.platform !== 'win32') {
    return res.status(400).json({ success: false, message: '仅支持 Windows 系统' });
  }
  const mode = (req.body && req.body.mode === 'file') ? 'file' : 'dir';

  const scriptPath = join(tmpdir(), 'sks-browse-' + mode + '-' + process.pid + '.ps1');
  try {
    writeFileSync(scriptPath, PS_SCRIPT, 'utf8');
  } catch (e) {
    return res.status(500).json({ success: false, message: '写入临时脚本失败: ' + e.message });
  }

  execFile('powershell.exe',
    ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-File', scriptPath, '-Mode', mode],
    { windowsHide: false },
    (err, stdout, stderr) => {
      try { unlinkSync(scriptPath); } catch (_) { /* 忽略清理失败 */ }
      // 打印调试信息到 cmd 控制台, 方便定位弹窗行为
      console.log(`[browse] mode=${mode} err=${err ? err.message : 'null'} stdout=${JSON.stringify(String(stdout || '').trim())} stderr=${JSON.stringify(String(stderr || '').trim())}`);
      if (err) {
        return res.status(500).json({
          success: false,
          message: '弹窗失败: ' + err.message + (stderr ? ' / ' + stderr.trim() : '')
        });
      }
      const allOut = String(stdout || '').trim();
      // 最后一行是实际选中路径(如果有), 前面的 DEBUG 行过滤掉
      const lines = allOut.split('\n').map(s => s.trim()).filter(Boolean);
      let selected = null;
      for (let i = lines.length - 1; i >= 0; i--) {
        const line = lines[i];
        if (!line.startsWith('DEBUG:')) { selected = line; break; }
      }
      res.json({ success: true, path: selected, mode, debug: lines });
    }
  );
});
