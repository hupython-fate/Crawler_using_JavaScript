// Windows 内置 OCR 桥接：调用 PowerShell 的 Windows.Media.Ocr 识别图片
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const OCR_PS1 = path.join(__dirname, 'ocr.ps1');
const RESULT_FILE = path.join(__dirname, 'ocr_result.txt');

// OCR 识别图片，返回每行文字（已去除空格）
function ocrImage(imagePath) {
  const abs = path.resolve(imagePath);
  execSync(`powershell -ExecutionPolicy Bypass -File "${OCR_PS1}" -Path "${abs}"`, { stdio: 'ignore' });
  const txt = fs.readFileSync(RESULT_FILE, 'utf8');
  return txt.split(/\r?\n/).filter((l) => l.trim()).map((l) => l.replace(/\s+/g, ''));
}

module.exports = { ocrImage };
