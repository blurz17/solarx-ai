<#
.SYNOPSIS
Fails when a golden fixture changed without an explicit `contract-change:` line.

.DESCRIPTION
The golden fixtures in tests/golden (responses, requests, fixtures and
manifest.json) are the regression net for the v1 -> v2 migration. Changing a
fixture is allowed, but it must be declared in the commit body so a reviewer can
see that the contract moved on purpose:

    contract-change: model output now includes the panel id

The guard compares the tree against origin/main (fetch it first with
`git fetch origin main`). If the branch has no shared history with origin/main
(this repository's plan branch descends from refactor/aspnet-migration, not from
the public main), it falls back to the nearest shared base and says so. The
executable comparison lives in tests/golden/verify.py; this script is the second
layer that makes a silent fixture refresh impossible.

.PARAMETER BaseRef
Reference to compare against. Defaults to origin/main.

.EXAMPLE
pwsh scripts/check-golden-changes.ps1

.EXAMPLE
pwsh scripts/check-golden-changes.ps1 -BaseRef origin/refactor/aspnet-migration
#>
[CmdletBinding()]
param(
    [string] $BaseRef = 'origin/main',
    [string[]] $FallbackRefs = @('origin/refactor/aspnet-migration', 'HEAD~1')
)

$ErrorActionPreference = 'Stop'

$repoRoot = (& git rev-parse --show-toplevel).Trim()
if ($LASTEXITCODE -ne 0 -or -not $repoRoot) {
    Write-Error 'golden guard: not inside a git repository.'
    exit 1
}

# Only fixture data counts: the harness (verify.py), capture.py and the README
# can change without moving the contract.
$goldenPaths = @(
    'tests/golden/responses',
    'tests/golden/requests',
    'tests/golden/fixtures',
    'tests/golden/manifest.json'
)

Push-Location $repoRoot
try {
    function Resolve-MergeBase([string] $Ref) {
        $sha = (& git merge-base HEAD $Ref 2>$null)
        if ($LASTEXITCODE -eq 0 -and $sha) {
            return $sha.Trim()
        }

        return $null
    }

    $baseSha = Resolve-MergeBase $BaseRef
    $usedRef = $BaseRef

    if (-not $baseSha) {
        foreach ($ref in $FallbackRefs) {
            if (-not (& git rev-parse --verify --quiet $ref 2>$null)) {
                continue
            }

            $baseSha = Resolve-MergeBase $ref
            if ($baseSha) {
                $usedRef = $ref
                break
            }
        }
    }

    if (-not $baseSha) {
        Write-Host "golden guard: no shared history with $BaseRef and no usable fallback; skipping."
        exit 0
    }

    if ($usedRef -ne $BaseRef) {
        Write-Host "golden guard: $BaseRef has no shared history; comparing against $usedRef ($baseSha)."
    }

    $changed = @(& git diff --name-only $baseSha HEAD -- $goldenPaths | Where-Object { $_ })
    if ($changed.Count -eq 0) {
        Write-Host 'golden guard: no fixture changes.'
        exit 0
    }

    Write-Host 'golden guard: fixture changes detected:'
    $changed | ForEach-Object { Write-Host "  $_" }

    $missing = @()
    $commits = @(& git log --format='%H' "$baseSha..HEAD" -- $goldenPaths | Where-Object { $_ })
    foreach ($sha in $commits) {
        $body = ((& git log -1 --format='%B' $sha) -join "`n")
        if ($body -notmatch '(?m)^\s*contract-change\s*:') {
            $subject = (& git log -1 --format='%s' $sha)
            $missing += "$sha $subject"
        }
    }

    if ($missing.Count -gt 0) {
        Write-Host ''
        Write-Host "ERROR: these commits change tests/golden without a 'contract-change:' line:" -ForegroundColor Red
        $missing | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
        Write-Host ''
        Write-Host "Add a line such as 'contract-change: <why the golden moved>' to each commit body."
        exit 1
    }

    Write-Host 'golden guard: every fixture change is declared with contract-change:'
    exit 0
}
finally {
    Pop-Location
}
