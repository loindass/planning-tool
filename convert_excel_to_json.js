// convert_excel_to_json.js
const XLSX = require('xlsx');
const fs   = require('fs');
const path = require('path');

// Point at your renamed file
const excelFile = 'tool.xlsm';

// Sheets you don’t want exported
const SKIP_SHEETS = ['Volume & Hours Tracker'];

try {
  const workbook = XLSX.readFile(excelFile);

  workbook.SheetNames.forEach((sheetName) => {
    if (SKIP_SHEETS.includes(sheetName)) {
      console.log(`Skipping sheet: ${sheetName}`);
      return;
    }

    const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: null });
    const outputFile = path.join(__dirname, `${sheetName}.json`);

    fs.writeFileSync(outputFile, JSON.stringify(data, null, 2));
    console.log(`Exported: ${sheetName}.json`);
  });
} catch (error) {
  console.error('Failed to convert Excel to JSON:', error.message);
}
