param([string]$Mode = 'dir')
Add-Type -AssemblyName System.Windows.Forms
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
$result = $d.ShowDialog()
Write-Output ("DEBUG: ShowDialog=" + $result + " FileName=" + $d.FileName)
if ($result -eq [System.Windows.Forms.DialogResult]::OK) {
  if ($Mode -eq 'dir') {
    Write-Output ([System.IO.Path]::GetDirectoryName($d.FileName))
  } else {
    Write-Output $d.FileName
  }
}
