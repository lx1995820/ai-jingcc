param(
    [string]$Jdk = 'C:\Program Files\Java\jdk-21',
    [string]$WebDir = (Join-Path $PSScriptRoot 'web'),
    [switch]$Check
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Invoke-BuildTool([string]$Exe, [string[]]$ArgList) {
    & $Exe @ArgList
    if ($LASTEXITCODE -ne 0) { throw "$Exe failed ($LASTEXITCODE)." }
}

function Get-PinnedSdk([string]$Archive, [string]$Hash, [string]$Marker) {
    if (Test-Path -LiteralPath (Join-Path $tools $Marker)) { return }
    $zip = Join-Path $tools $Archive
    if (!(Test-Path -LiteralPath $zip)) {
        Invoke-BuildTool 'curl.exe' @('-fsSL', '--retry', '2', "https://dl.google.com/android/repository/$Archive", '-o', $zip)
    }
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath $zip).Hash -ne $Hash) {
        throw "SDK checksum failure: $Archive"
    }
    Invoke-BuildTool 'tar.exe' @('-xf', $zip, '-C', $tools)
}

if (!(Test-Path -LiteralPath (Join-Path $WebDir 'index.html'))) { throw 'WebDir requires index.html.' }
if (!(Test-Path -LiteralPath (Join-Path $Jdk 'bin/javac.exe'))) { throw 'Supply -Jdk with a JDK 21 path.' }
$WebDir = (Resolve-Path -LiteralPath $WebDir).Path
$tools = Join-Path $PSScriptRoot '.tools'
$apk = Join-Path $PSScriptRoot 'dist/TwinBlade.apk'
$android = Join-Path $PSScriptRoot 'android'
$out = Join-Path $PSScriptRoot ('build/' + [guid]::NewGuid().ToString('N'))
if ($Check) { $apk = Join-Path $out 'check.apk' }
$null = New-Item -ItemType Directory -Force -Path $tools, (Split-Path $apk), "$out/classes", "$out/gen", "$out/dex"
Get-PinnedSdk 'build-tools_r35_windows.zip' '5753c679a1b90bcf6fbc9945a2ce39dfb9e74f1df0831a1e1866ae5b594326f0' 'android-15/aapt2.exe'
Get-PinnedSdk 'platform-35_r02.zip' '0988cacad01b38a18a47bac14a0695f246bc76c1b06c0eeb8eb0dc825ab0c8e0' 'android-35/android.jar'
$bt = Join-Path $tools 'android-15'
$platform = Join-Path $tools 'android-35/android.jar'
$bin = Join-Path $Jdk 'bin'
$key = Join-Path $tools 'local-debug.jks'

Invoke-BuildTool "$bt/aapt2.exe" @('compile', '--dir', "$android/res", '-o', "$out/res.zip")
Invoke-BuildTool "$bt/aapt2.exe" @('link', '-I', $platform, '--manifest', "$android/AndroidManifest.xml",
    '-A', $WebDir, '--java', "$out/gen", '-o', "$out/unsigned.apk", "$out/res.zip")
$sources = @(Get-ChildItem -LiteralPath "$android/src","$out/gen" -Recurse -Filter '*.java' -File |
    Select-Object -ExpandProperty FullName)
Invoke-BuildTool "$bin/javac.exe" (@('-encoding', 'UTF-8', '--release', '8', '-classpath', $platform,
    '-d', "$out/classes") + $sources)
Invoke-BuildTool "$bin/jar.exe" @('--create', '--file', "$out/app.jar", '-C', "$out/classes", '.')
Invoke-BuildTool "$bin/java.exe" @('-cp', "$bt/lib/d8.jar", 'com.android.tools.r8.D8',
    '--min-api', '26', '--lib', $platform, '--output', "$out/dex", "$out/app.jar")
Push-Location -LiteralPath "$out/dex"
try {
    Invoke-BuildTool "$bt/aapt.exe" @('add', "$out/unsigned.apk", 'classes.dex')
} finally {
    Pop-Location
}
Invoke-BuildTool "$bt/zipalign.exe" @('-f', '4', "$out/unsigned.apk", "$out/aligned.apk")

# Local sideload testing only. Keep this private key out of archives and source control.
if (!(Test-Path -LiteralPath $key)) {
    Invoke-BuildTool "$bin/keytool.exe" @('-genkeypair', '-alias', 'androiddebugkey', '-keystore', $key,
        '-storepass', 'android', '-keypass', 'android', '-dname', 'CN=TwinBlade Debug,O=Local,C=CN',
        '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10000', '-noprompt')
}
$signer = "$bt/lib/apksigner.jar"
Invoke-BuildTool "$bin/java.exe" @('-jar', $signer, 'sign', '--ks', $key, '--ks-pass', 'pass:android',
    '--v4-signing-enabled', 'false', '--out', $apk, "$out/aligned.apk")
Invoke-BuildTool "$bin/java.exe" @('-jar', $signer, 'verify', '--verbose', $apk)
Invoke-BuildTool "$bt/zipalign.exe" @('-c', '4', $apk)
Invoke-BuildTool "$bt/aapt.exe" @('dump', 'permissions', $apk)
Get-FileHash -Algorithm SHA256 -LiteralPath $apk | Format-List Path, Hash
