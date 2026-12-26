#requires -Version 7.2
param(
    [Parameter(Mandatory)][ValidateSet('crm','felix')][string]$Project,
    [string]$RestoreCheck
)
$ErrorActionPreference='Stop'
$root=Join-Path $env:LOCALAPPDATA 'Felix.ControlCenter'
$keys=Join-Path $root 'ssh-keys'
$pin=Join-Path $keys 'luna-126.known'
$hostAddress=(Get-Content -LiteralPath $pin -Raw).Trim().Split(' ')[0]
if($hostAddress -notmatch '^[0-9.]+$'){throw 'Expected pinned IPv4 address'}
$dir=Join-Path "$env:LOCALAPPDATA\Felix.ControlCenter.Backups\Supabase" $Project
[void][IO.Directory]::CreateDirectory($dir)
$info=[Diagnostics.ProcessStartInfo]::new("$env:SystemRoot\System32\OpenSSH\ssh.exe")
$info.UseShellExecute=$false
$info.RedirectStandardOutput=$true
$info.RedirectStandardInput=$true
$info.RedirectStandardError=$true
$info.CreateNoWindow=$true
$action=if($RestoreCheck){'restore-check'}else{'snapshot'}
foreach($item in '-F','none','-T','-o','StrictHostKeyChecking=yes','-o','GlobalKnownHostsFile=none','-o',('UserKnownHostsFile="'+$pin.Replace('\','/')+'"'),'-o','ConnectTimeout=12','-o','ServerAliveInterval=15','-o','ServerAliveCountMax=3','-o','IdentitiesOnly=yes','-o','BatchMode=yes','-i',"$keys\felix-vps-ed25519","root@$hostAddress","bash /srv/felix-stage/source/scripts/vps/$action.sh $Project"){
    $info.ArgumentList.Add($item)
}
$context=[Text.Encoding]::UTF8.GetBytes("Felix Supabase v1 $Project")
$scope=[Security.Cryptography.DataProtectionScope]::CurrentUser
if($RestoreCheck){
    $raw=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($RestoreCheck),$context,$scope)
}
$buffer=[IO.MemoryStream]::new()
$process=[Diagnostics.Process]::Start($info)
try {
    $errors=$process.StandardError.ReadToEndAsync()
    $copy=$process.StandardOutput.BaseStream.CopyToAsync($buffer)
    if($RestoreCheck){$process.StandardInput.BaseStream.Write($raw,0,$raw.Length)}
    $process.StandardInput.Close()
    if(!$process.WaitForExit(480000)){throw 'SSH timeout'}
    $copy.GetAwaiter().GetResult() | Out-Null
    $message=$errors.GetAwaiter().GetResult()
    if($process.ExitCode -ne 0){throw "SSH $($process.ExitCode) $message"}
    if($RestoreCheck){
        if([Text.Encoding]::UTF8.GetString($buffer.ToArray()).Trim() -ne "$Project verified"){throw 'Restore verification failed'}
        "$Project restored in isolated PostgreSQL"
    }else{
        $raw=$buffer.ToArray()
        if($raw.Length -lt 100 -or $raw[0] -ne 31 -or $raw[1] -ne 139){throw 'Invalid snapshot'}
        $file=Join-Path $dir "$Project-$([DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff')).fccdb"
        $stage=$file+'.part'
        $protected=[Security.Cryptography.ProtectedData]::Protect($raw,$context,$scope)
        [IO.File]::WriteAllBytes($stage,$protected)
        $roundtrip=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($stage),$context,$scope)
        if([Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($raw)) -ne [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($roundtrip))){throw 'Checksum mismatch'}
        [IO.File]::Move($stage,$file)
        $file
    }
} finally {
    if(!$process.HasExited){$process.Kill($true)}
    $process.Dispose()
    $buffer.Dispose()
}
