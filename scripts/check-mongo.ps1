$srvs = Resolve-DnsName -Name '_mongodb._tcp.local-aid.ukpujvl.mongodb.net' -Type SRV -ErrorAction SilentlyContinue
if (-not $srvs) {
  Write-Output 'No SRV records found or SRV lookup failed.'
} else {
  foreach ($s in $srvs) {
    $t = $s.NameTarget
    Write-Output "--- Testing $t:27017 ---"
    Test-NetConnection -ComputerName $t -Port 27017 -InformationLevel Detailed
  }
}

Write-Output "--- A records for local-aid.ukpujvl.mongodb.net ---"
Resolve-DnsName -Name 'local-aid.ukpujvl.mongodb.net' -Type A -ErrorAction SilentlyContinue
