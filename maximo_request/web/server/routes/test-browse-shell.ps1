$shell = New-Object -ComObject Shell.Application
$root = $shell.NameSpace(0x11)
$opts = 0x400
$dialog = $shell.BrowseForFolder(0, "请选择导入目录(可双击进入, 选好后点确定)", $opts, $root)
if ($dialog -ne $null) {
  $item = $dialog.Self
  if ($item -ne $null) { Write-Output $item.Path }
}
