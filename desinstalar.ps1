# Remove os atalhos do Bolso (os seus dados e esta pasta continuam)

$destinos = @(
    [Environment]::GetFolderPath('Desktop'),
    (Join-Path ([Environment]::GetFolderPath('StartMenu')) 'Programs')
)

foreach ($destino in $destinos) {
    $atalho = Join-Path $destino 'Bolso.lnk'
    try { if (Test-Path $atalho) { Remove-Item $atalho -ErrorAction Stop } } catch { }
}

Write-Host 'Atalhos do Bolso removidos.'
Read-Host 'Aperte Enter para fechar'
