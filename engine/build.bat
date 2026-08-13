@echo off
set CSC_PATH=C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe

if not exist "%CSC_PATH%" (
    set CSC_PATH=C:\Windows\Microsoft.NET\Framework\v4.0.30319\csc.exe
)

if not exist "%CSC_PATH%" (
    echo [ERROR] csc.exe not found. Please ensure .NET Framework is installed.
    exit /b 1
)

echo Compiling AutoTyperEngine.cs...
"%CSC_PATH%" /target:exe /out:"%~dp0AutoTyperEngine.exe" /optimize+ /platform:anycpu "%~dp0AutoTyperEngine.cs"

if %ERRORLEVEL% EQU 0 (
    echo [SUCCESS] AutoTyperEngine.exe built successfully.
) else (
    echo [ERROR] Compilation failed.
    exit /b 1
)
