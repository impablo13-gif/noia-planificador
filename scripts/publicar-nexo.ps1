# Publica la VERSIÓN COMERCIAL de Nexo (sin datos del club ni prompts
# personales) en GitHub Pages, en un repositorio aparte que solo contiene la
# app ya construida (no el código fuente). No toca noia-planificador.
#
# Uso (desde PowerShell, en la carpeta banquillo-wt):
#   .\scripts\publicar-nexo.ps1                       # repo impablo13-gif/nexo
#   .\scripts\publicar-nexo.ps1 -Repo usuario/otro    # otro nombre
param([string]$Repo = 'impablo13-gif/nexo', [switch]$ConNube)
# -ConNube: version publica (sin datos de club) con el login de tu cuenta; usala con -Repo impablo13-gif/nexo-personal
if ($ConNube) { $env:NEXO_CON_NUBE = '1' }

# Windows PowerShell 5.1 trata como error cualquier aviso que un programa
# escriba en stderr (vite, git): se comprueba el código de salida de cada paso.
$ErrorActionPreference = 'Continue'
$nombre = $Repo.Split('/')[1]
# Una carpeta de salida por repositorio: así cada una conserva su propio remoto y no se pisan
# (nexo -> nexo-publico, como siempre; otro repositorio -> nexo-publico-<nombre>).
$salida = Join-Path $env:USERPROFILE ("Documents\" + $(if ($nombre -eq 'nexo') { 'nexo-publico' } else { "nexo-publico-$nombre" }))

Write-Host "1/4 Construyendo la versión pública..."
$env:NEXO_PUBLICO = '1'
$env:NEXO_BASE = "/$nombre/"
cmd /c "npx vite build --outDir `"$salida`" --emptyOutDir 2>&1" | Select-Object -Last 2
if ($LASTEXITCODE -ne 0) { Remove-Item Env:NEXO_PUBLICO; Remove-Item Env:NEXO_BASE; throw 'La construcción ha fallado. No se publica.' }
Remove-Item Env:NEXO_PUBLICO; Remove-Item Env:NEXO_BASE

Write-Host "2/4 Comprobando que no van datos personales..."
$prohibido = 'Portus|Alonso Rodr|Pablo|Trepalio|METODOLOG|NPA Stats|Noia'
$hallado = Select-String -Path (Join-Path $salida 'assets\*.js'), (Join-Path $salida 'index.html') -Pattern $prohibido -CaseSensitive -List
if (-not (Test-Path (Join-Path $salida 'index.html'))) { throw "No se ha generado la app. No se publica." }
if ($hallado) { throw "Aparecen datos personales en la build: $($hallado.Filename -join ', '). No se publica." }
New-Item -ItemType File -Force (Join-Path $salida '.nojekyll') | Out-Null
Copy-Item (Join-Path $salida 'index.html') (Join-Path $salida '404.html') -Force

Write-Host "3/4 Preparando el repositorio $Repo..."
Push-Location $salida
if (-not (Test-Path .git)) { git init -b main | Out-Null }
git add -A
git commit -m "Nexo $(Get-Date -Format 'yyyy-MM-dd HH:mm')" | Out-Null
$existe = gh repo view $Repo 2>$null
if (-not $existe) { gh repo create $Repo --public --description "Nexo · centro de operaciones del cuerpo técnico de fútbol sala" }
# El remoto apunta siempre al repositorio pedido (nunca se sube a otro por arrastre de una ejecución anterior).
$url = "https://github.com/$Repo.git"
git remote get-url origin 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { git remote add origin $url } else { git remote set-url origin $url }
git push -u origin main --force

Write-Host "4/4 Activando GitHub Pages..."
if (-not $existe) { gh api -X POST "repos/$Repo/pages" -f "source[branch]=main" -f "source[path]=/" 2>$null }
Pop-Location
Write-Host "Listo. En unos minutos: https://$($Repo.Split('/')[0]).github.io/$nombre/"
