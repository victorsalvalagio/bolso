# =========================================================
# INSTALADOR DO BOLSO
# Cria o atalho "Bolso" na Área de Trabalho e no menu Iniciar.
# O atalho abre o app em janela própria (modo aplicativo do
# Edge ou do Chrome), direto dos arquivos desta pasta.
# Não precisa de internet nem de servidor.
# =========================================================

$pasta = Split-Path -Parent $MyInvocation.MyCommand.Path
$index = Join-Path $pasta 'index.html'
$icone = Join-Path $pasta 'icons\bolso.ico'

if (-not (Test-Path $index)) {
    Write-Host 'Não encontrei o index.html. Rode o instalador de dentro da pasta do Bolso.'
    Read-Host 'Aperte Enter para sair'
    exit 1
}

# Endereço do arquivo no formato que o navegador entende (file:///...)
$endereco = ([System.Uri]::new($index)).AbsoluteUri

# Procura o Edge (vem em todo Windows) ou o Chrome
$navegadores = @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)

$navegador = $navegadores | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

if (-not $navegador) {
    Write-Host 'Não encontrei o Microsoft Edge nem o Google Chrome neste computador.'
    Read-Host 'Aperte Enter para sair'
    exit 1
}

$shell = New-Object -ComObject WScript.Shell

function Criar-Atalho($pastaDestino) {
    $atalho = $shell.CreateShortcut((Join-Path $pastaDestino 'Bolso.lnk'))
    $atalho.TargetPath = $navegador
    $atalho.Arguments = "--app=`"$endereco`""
    $atalho.IconLocation = "$icone,0"
    $atalho.WorkingDirectory = $pasta
    $atalho.Description = 'Bolso - finanças pessoais'
    $atalho.Save()
}

# Área de Trabalho
$naAreaDeTrabalho = $false
try {
    Criar-Atalho ([Environment]::GetFolderPath('Desktop'))
    $naAreaDeTrabalho = $true
} catch { }

# Menu Iniciar (em computadores de empresa essa pasta pode ficar
# num servidor da rede e não deixar gravar)
$noMenuIniciar = $false
try {
    Criar-Atalho (Join-Path ([Environment]::GetFolderPath('StartMenu')) 'Programs')
    $noMenuIniciar = $true
} catch { }

Write-Host ''

if (-not $naAreaDeTrabalho -and -not $noMenuIniciar) {
    Write-Host 'Não consegui criar os atalhos neste computador.'
    Write-Host "Você ainda pode abrir o Bolso pelo index.html desta pasta."
} else {
    Write-Host 'Pronto! O Bolso foi instalado.'
    if ($naAreaDeTrabalho) { Write-Host '- Ícone criado na Área de Trabalho.' }

    if ($noMenuIniciar) {
        Write-Host '- Atalho criado no menu Iniciar (pesquise "Bolso").'
    } else {
        Write-Host '- O Windows não deixou criar o atalho no menu Iniciar (comum em computador de empresa).'
        Write-Host '  Para ter no Iniciar: clique com o botão direito no ícone da Área de Trabalho'
        Write-Host '  e escolha "Fixar no Iniciar" ou "Fixar na barra de tarefas".'
    }

    Write-Host ''
    Write-Host 'Se mudar esta pasta de lugar, rode o instalador de novo.'
}

Write-Host ''
Read-Host 'Aperte Enter para fechar'
