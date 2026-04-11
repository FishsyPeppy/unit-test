
param (
    [int]$SheetIndex = 1,
    [int]$MaxRows = 20
)

$ExcelPath = Join-Path $PSScriptRoot "test case sqa.xlsx"

if (-not (Test-Path $ExcelPath)) {
    Write-Error "Không tìm thấy file 'test case sqa.xlsx' tại thư mục hiện tại."
    return
}

$Excel = New-Object -ComObject Excel.Application
$Excel.Visible = $false
try {
    $Workbook = $Excel.Workbooks.Open($ExcelPath)
    $Sheet = $Workbook.Worksheets.Item($SheetIndex)
    
    Write-Host "--------------------------------------------------" -ForegroundColor Cyan
    Write-Host "ĐANG ĐỌC SHEET: $($Sheet.Name) (Index: $SheetIndex)" -ForegroundColor Yellow
    Write-Host "--------------------------------------------------" -ForegroundColor Cyan

    for ($r = 1; $r -le $MaxRows; $r++) {
        $line = ""
        for ($c = 1; $c -le 8; $c++) {
            $cellText = $Sheet.Cells.Item($r, $c).Text
            if ($cellText) {
                $line += "[$cellText]`t"
            }
        }
        if ($line) {
            Write-Host $line
        }
    }
    Write-Host "--------------------------------------------------" -ForegroundColor Cyan
}
catch {
    Write-Error "Có lỗi xảy ra khi đọc file Excel: $($_.Exception.Message)"
}
finally {
    if ($Workbook) { $Workbook.Close($false) }
    $Excel.Quit()
    [System.Runtime.Interopservices.Marshal]::ReleaseComObject($Excel) | Out-Null
}
