param(
    [Parameter(Mandatory=$true)][string]$Installer,
    [string]$PreviousWindowsDirectory,
    [string]$ScratchParent = [IO.Path]::GetTempPath(),
    [switch]$NoSandbox,
    [switch]$Keep
)
$ErrorActionPreference = 'Stop'
$Installer = (Resolve-Path -LiteralPath $Installer).Path
$base = (Resolve-Path -LiteralPath $ScratchParent).Path.TrimEnd('\')
$scratch = Join-Path $base ('simplepad-setup-qa-' + [guid]::NewGuid().ToString('N'))
$null = [IO.Directory]::CreateDirectory($scratch)
$target = Join-Path $scratch 'Programs\Simple Pad'
$menu = Join-Path $scratch 'Menu'
$desktop = Join-Path $scratch 'Desktop'
$profile = Join-Path $scratch 'Profile'
$null = [IO.Directory]::CreateDirectory($profile)
$program = Join-Path $target 'Simple Pad.exe'
$appKey = 'Software\a05f46c3-e51a-5f33-b2b8-1aa6bffc8879'
$arpKey = 'Software\Microsoft\Windows\CurrentVersion\Uninstall\a05f46c3-e51a-5f33-b2b8-1aa6bffc8879'
function Assert-Check([bool]$ok, [string]$message) { if (!$ok) { throw $message } }
function Invoke-Profile([string]$mode) {
    $nodeArgs = @((Join-Path $PSScriptRoot 'installed-profile.cjs'), $mode, $program, $profile)
    if ($NoSandbox) { $nodeArgs += '--no-sandbox' }
    & node @nodeArgs
    if ($LASTEXITCODE) { throw "Falló la prueba de perfil $mode" }
}
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;
public static class SimplePadTestRegistry {
    [DllImport("advapi32.dll", CharSet=CharSet.Unicode)]
    public static extern int RegLoadAppKey(string file, out SafeRegistryHandle handle, int access, int options, int reserved);
}
'@
$handle = $null
$rc = [SimplePadTestRegistry]::RegLoadAppKey((Join-Path $scratch 'private.hiv'), [ref]$handle, 0xF003F, 1, 0)
if ($rc -ne 0) { throw "Falló RegLoadAppKey: $rc" }
$registry = [Microsoft.Win32.RegistryKey]::FromHandle($handle)
# Load the actual EXE into memory so both the installer and uninstaller can be inspected without locking their files.
$asm = [Reflection.Assembly]::Load([IO.File]::ReadAllBytes($Installer))
function New-InstallContext($assembly) {
    $constructor = $assembly.GetType('SimplePadSetup.Installation').GetConstructors()[0]
    return $constructor.Invoke([object[]]@($registry.PSObject.BaseObject, [string]$target, [string]$menu, [string]$desktop))
}
$setup = New-InstallContext $asm
$progress = [Action[int,string]] { param($percent,$message) }
$src = Split-Path $PSScriptRoot
$launcher = Join-Path $menu 'Simple Pad.lnk'
try {
    if ($PreviousWindowsDirectory) {
        $previous = (Resolve-Path -LiteralPath $PreviousWindowsDirectory).Path
        Assert-Check ((Get-Item -LiteralPath (Join-Path $previous 'Simple Pad.exe')).VersionInfo.ProductVersion -match '^1\.2\.1') 'Se esperaba la versión histórica 1.2.1'
        $null = [IO.Directory]::CreateDirectory($target)
        foreach ($item in (Get-ChildItem -LiteralPath $previous)) { Copy-Item -LiteralPath $item.FullName -Destination $target -Force -Recurse }
        $oldKey = $registry.CreateSubKey($appKey); $oldKey.SetValue('InstallLocation',$target); $oldKey.Close()
        $oldArp = $registry.CreateSubKey($arpKey); $oldArp.SetValue('DisplayVersion','1.2.1'); $oldArp.Close()
        [IO.File]::WriteAllText((Join-Path $target 'nota-personal.txt'), 'Conservar este archivo ajeno al instalador.')
        Invoke-Profile 'seed'
        $oldAsar = Join-Path $target 'resources\app.asar'
        $before = (Get-FileHash -LiteralPath $oldAsar).Hash
        $lock = [IO.File]::Open($oldAsar, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::None)
        $failed = $false
        try { $setup.Run($false, $progress) } catch { $failed = $true } finally { $lock.Dispose() }
        Assert-Check $failed 'Una actualización con un archivo bloqueado debía abortar'
        Assert-Check ((Get-FileHash -LiteralPath $oldAsar).Hash -eq $before) 'La reversión no restauró la versión anterior'
    }
    $setup.Run($false, $progress)
    $setup.Run($false, $progress)
    $version = (Get-Content -LiteralPath (Join-Path $src 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
    $entry = $registry.OpenSubKey($arpKey)
    Assert-Check ($entry.GetValue('DisplayVersion') -eq $version -and $entry.GetValue('InstallLocation') -eq $target) 'Registro de Windows incorrecto'
    $expectedQuiet = '"' + (Join-Path $target 'Uninstall Simple Pad.exe') + '" /S'
    Assert-Check ($entry.GetValue('QuietUninstallString') -eq $expectedQuiet) 'QuietUninstallString incorrecto'
    $entry.Close()
    $pointsTo = $asm.GetType('SimplePadSetup.Shortcut').GetMethod('PointsTo', [Reflection.BindingFlags]'NonPublic,Static')
    Assert-Check ($pointsTo.Invoke($null, [object[]]@([string]$launcher, [string]$program))) 'El acceso del menú Inicio tiene un destino incorrecto'
    $linkBytes = [IO.File]::ReadAllBytes($launcher)
    $identity = [BitConverter]::ToString([Text.Encoding]::Unicode.GetBytes('com.simplepad.app'))
    Assert-Check ([BitConverter]::ToString($linkBytes).Contains($identity)) 'La identidad del acceso directo no coincide'
    Assert-Check ((Get-Item -LiteralPath $program).VersionInfo.ProductVersion -eq $version) 'Versión del ejecutable incorrecta'
    & node (Join-Path $PSScriptRoot 'verify-installed-asar.cjs') $target
    if ($LASTEXITCODE) { throw 'El paquete instalado no coincide con el proyecto' }
    if ($PreviousWindowsDirectory) { Invoke-Profile 'read' } else { Invoke-Profile 'seed' }

    $uninstaller = Join-Path $target 'Uninstall Simple Pad.exe'
    $unAsm = [Reflection.Assembly]::Load([IO.File]::ReadAllBytes($uninstaller))
    $cleaner = New-InstallContext $unAsm
    $cleaner.Run($true,$progress)
    Assert-Check (!(Test-Path -LiteralPath $program) -and !(Test-Path -LiteralPath $launcher)) 'La desinstalación dejó la aplicación o el acceso directo'
    Assert-Check ($null -eq $registry.OpenSubKey($arpKey)) 'La desinstalación dejó el registro del programa'
    if ($PreviousWindowsDirectory) { Assert-Check (Test-Path -LiteralPath (Join-Path $target 'nota-personal.txt')) 'Se perdió un archivo personal' }
    $setup.Run($false, $progress)
    Invoke-Profile 'read'
    "OK instalación, actualización/reinstalación, carpeta de Inicio, registro privado y desinstalación"
    if ($Keep) { "Instalación de ensayo: $target" }
} finally {
    $registry.Close()
    $handle.Dispose()
    if (!$Keep -and (Test-Path -LiteralPath $scratch)) {
        $actual = (Resolve-Path -LiteralPath $scratch).Path
        if ([IO.Path]::GetDirectoryName($actual) -ne $base -or [IO.Path]::GetFileName($actual) -notmatch '^simplepad-setup-qa-[a-f0-9]{32}$') { throw 'Directorio temporal inesperado' }
        Remove-Item -LiteralPath $actual -Recurse -Force
    }
}
