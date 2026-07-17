$srvs = Resolve-DnsName -Name '_mongodb._tcp.local-aid.ukpujvl.mongodb.net' -Type SRV -ErrorAction SilentlyContinue
if ($srvs) {
  $srvs | Select-Object -Property NameTarget,Port,Priority,Weight | Sort-Object -Property NameTarget | Format-List
} else {
  Write-Output 'No SRV records found.'
}
