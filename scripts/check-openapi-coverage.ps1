<#
.SYNOPSIS
Checks that every ASP.NET Core controller route is present in openapi.yaml as implemented.

.DESCRIPTION
Reads the class-level [Route(...)] and action-level [HttpVerb(...)] attributes from
src/SolarX.Api/Controllers/*.cs, joins them into paths, and verifies that
docs/api/openapi.yaml contains the same method + path with
`x-solarx-status: implemented`.

It also runs the reverse check: an operation marked `implemented` in the spec
must have a controller route. That catches a spec that claims a promise the API
does not keep.

Paths are compared after replacing route parameters (`{id}` vs `{datasetId}`) with
`{}`. The script fails (exit 1) on any mismatch.

.EXAMPLE
pwsh scripts/check-openapi-coverage.ps1
#>
[CmdletBinding()]
param(
    [string] $ApiProject = 'src/SolarX.Api',
    [string] $SpecPath = 'docs/api/openapi.yaml'
)

$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$controllersPath = Join-Path $repoRoot (Join-Path $ApiProject 'Controllers')
$specFullPath = Join-Path $repoRoot $SpecPath

if (-not (Test-Path -LiteralPath $controllersPath)) {
    Write-Error "openapi coverage: controllers folder not found: $controllersPath"
    exit 1
}

if (-not (Test-Path -LiteralPath $specFullPath)) {
    Write-Error "openapi coverage: spec not found: $specFullPath"
    exit 1
}

function Join-Route([string] $Base, [string] $Template) {
    $parts = @($Base, $Template) | Where-Object { $_ -and $_.Trim() -ne '' }
    $joined = ($parts -join '/') -replace '/+', '/'
    $joined = $joined.Trim()
    if (-not $joined.StartsWith('/')) {
        $joined = '/' + $joined
    }

    return $joined.TrimEnd('/')
}

function Normalize-Path([string] $Path) {
    return ($Path -replace '\{[^}]+\}', '{}').TrimEnd('/')
}

# ---------------------------------------------------------------------------
# Controller routes
# ---------------------------------------------------------------------------

$controllerRoutes = [ordered]@{}

foreach ($file in Get-ChildItem -LiteralPath $controllersPath -Filter '*.cs' | Sort-Object Name) {
    $lines = @(Get-Content -LiteralPath $file.FullName -Encoding utf8)

    # Find all class declarations in the file with their line numbers, so that
    # files containing multiple controllers (e.g. WorkspacesController.cs also
    # defines PlantsController) associate each action with its own class's
    # route base instead of the first class's base.
    $classDeclarations = @()
    for ($index = 0; $index -lt $lines.Count; $index++) {
        if ($lines[$index] -match '^\s*public\s+(?:sealed\s+)?class\s+(\w+)') {
            $classDeclarations += [pscustomobject]@{
                Name = $matches[1]
                Line = $index
            }
        }
    }

    if ($classDeclarations.Count -eq 0) {
        # Base classes (ApiControllerBase) and helper types have no routes.
        continue
    }

    # Process each class: associate its route base with only its own Http actions.
    for ($ci = 0; $ci -lt $classDeclarations.Count; $ci++) {
        $class = $classDeclarations[$ci]
        $startLine = if ($ci -gt 0) { $classDeclarations[$ci - 1].Line } else { 0 }
        $endLine   = if ($ci -lt $classDeclarations.Count - 1) { $classDeclarations[$ci + 1].Line } else { $lines.Count }

        # Route base for this class: Route attributes between previous class and this class.
        $bases = @()
        for ($index = $startLine; $index -lt $class.Line; $index++) {
            foreach ($match in [regex]::Matches($lines[$index], '\[Route\("([^"]+)"\)\]')) {
                $bases += $match.Groups[1].Value
            }
        }

        if ($bases.Count -eq 0) {
            continue
        }

        foreach ($base in $bases) {
            if ($base -match '\[(controller|action)\]') {
                Write-Error "openapi coverage: token routes are not supported ($($file.Name): $base)"
                exit 1
            }
        }

        # Http actions for this class: between this class and the next class.
        $actions = @()
        for ($index = $class.Line; $index -lt $endLine; $index++) {
            $match = [regex]::Match(
                $lines[$index],
                '\[Http(Get|Post|Put|Delete|Patch|Head|Options)(?:\("([^"]*)"\))?\]')
            if ($match.Success) {
                $actions += [pscustomobject]@{
                    Method   = $match.Groups[1].Value.ToUpperInvariant()
                    Template = $match.Groups[2].Value
                }
            }
        }

        foreach ($base in $bases) {
            foreach ($action in $actions) {
                $path = Join-Route $base $action.Template
                $key = "$($action.Method) $(Normalize-Path $path)"
                $controllerRoutes[$key] = [pscustomobject]@{
                    Method = $action.Method
                    Path   = $path
                    File   = $file.Name
                }
            }
        }
    }
}

# ---------------------------------------------------------------------------
# Spec operations
# ---------------------------------------------------------------------------

$specOperations = @{}
$inPaths = $false
$currentPath = $null
$currentOperation = $null

foreach ($line in Get-Content -LiteralPath $specFullPath -Encoding utf8) {
    if ($line -match '^paths:\s*$') {
        $inPaths = $true
        continue
    }

    if ($inPaths -and $line -match '^[^\s]') {
        $inPaths = $false
    }

    if (-not $inPaths) {
        continue
    }

    if ($line -match '^  (/\S*):\s*$') {
        $currentPath = $Matches[1]
        $currentOperation = $null
        continue
    }

    if ($currentPath -and $line -match '^    (get|post|put|delete|patch|head|options):\s*$') {
        $currentOperation = $Matches[1].ToUpperInvariant()
        continue
    }

    if ($currentPath -and $currentOperation -and $line -match '^      x-solarx-status:\s*(\S+)\s*$') {
        $status = $Matches[1]
        $key = "$currentOperation $(Normalize-Path $currentPath)"
        $specOperations[$key] = [pscustomobject]@{
            Method = $currentOperation
            Path   = $currentPath
            Status = $status
        }
        $currentOperation = $null
    }
}

# ---------------------------------------------------------------------------
# Compare both directions
# ---------------------------------------------------------------------------

$errors = @()
$implemented = @($specOperations.Keys | Where-Object { $specOperations[$_].Status -eq 'implemented' })

Write-Host "openapi coverage: $($controllerRoutes.Count) controller route(s), $($specOperations.Count) documented operation(s), $($implemented.Count) implemented"

foreach ($key in $controllerRoutes.Keys) {
    $route = $controllerRoutes[$key]
    if (-not $specOperations.ContainsKey($key)) {
        $errors += "$($route.Method) $($route.Path) is missing from $SpecPath ($($route.File))"
        continue
    }

    $status = $specOperations[$key].Status
    if ($status -ne 'implemented') {
        $errors += "$($route.Method) $($route.Path) is '$status' in $SpecPath, expected 'implemented' ($($route.File))"
        continue
    }

    Write-Host "  OK   $($route.Method) $($route.Path)"
}

foreach ($key in $implemented) {
    if (-not $controllerRoutes.Contains($key)) {
        $operation = $specOperations[$key]
        $errors += "$($operation.Method) $($operation.Path) is marked 'implemented' in $SpecPath but no controller route matches"
    }
}

if ($errors.Count -gt 0) {
    Write-Host ''
    foreach ($message in $errors) {
        Write-Host "ERROR $message" -ForegroundColor Red
    }

    exit 1
}

Write-Host 'openapi coverage: every controller route is documented as implemented.'
exit 0
