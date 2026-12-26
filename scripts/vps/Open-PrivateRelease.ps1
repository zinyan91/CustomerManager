#requires -Version 7.2
$ErrorActionPreference = 'Stop'
$keys = Join-Path $env:LOCALAPPDATA 'Felix.ControlCenter/ssh-keys'
$pin = Join-Path $keys 'luna-126.known'
$address = (Get-Content -LiteralPath $pin -Raw).Trim().Split(' ')[0]
if ($address -notmatch '^[0-9.]+$') { throw 'Địa chỉ VPS không hợp lệ.' }

$options = @(
    '-F', 'none', '-N', '-T', '-o', 'StrictHostKeyChecking=yes',
    '-o', 'GlobalKnownHostsFile=none', '-o', "UserKnownHostsFile=$pin",
    '-o', 'ConnectTimeout=12', '-o', 'IdentitiesOnly=yes', '-o', 'BatchMode=yes',
    '-o', 'ExitOnForwardFailure=yes', '-o', 'ServerAliveInterval=30',
    '-i', "$keys/felix-vps-ed25519",
    '-L', '127.0.0.1:25100:172.20.0.2:25100',
    '-L', '127.0.0.1:25101:172.20.0.3:25101',
    '-L', '127.0.0.1:25111:172.20.0.3:25111',
    '-L', '127.0.0.1:25112:172.20.0.3:25112',
    "root@$address"
)
& "$env:SystemRoot/System32/OpenSSH/ssh.exe" @options
if ($LASTEXITCODE -ne 0) { throw 'Không mở được đường hầm SSH. Kiểm tra kết nối và các cổng đang dùng.' }
