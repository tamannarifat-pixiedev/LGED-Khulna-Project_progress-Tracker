const fs = require('fs');

// Fix ProjectDetailView.tsx - remove Time Expired option
let c = fs.readFileSync('src/components/ProjectDetailView.tsx', 'utf8');
c = c.replace(/<option value="Time Expired">Time Expired<\/option>\r?\n/, '');
fs.writeFileSync('src/components/ProjectDetailView.tsx', c);
console.log('Fixed ProjectDetailView.tsx');

// Fix SchemeEditDrawer.tsx - remove Time Expired option
c = fs.readFileSync('src/components/SchemeEditDrawer.tsx', 'utf8');
c = c.replace(/<option value="Time Expired">Time Expired<\/option>\r?\n/, '');
fs.writeFileSync('src/components/SchemeEditDrawer.tsx', c);
console.log('Fixed SchemeEditDrawer.tsx');

// Fix StatusText.tsx - remove Time Expired case
c = fs.readFileSync('src/components/StatusText.tsx', 'utf8');
c = c.replace(/case 'Time Expired':\r?\n\s+return[^;]+;\r?\n/, '');
fs.writeFileSync('src/components/StatusText.tsx', c);
console.log('Fixed StatusText.tsx');

// Fix pdfReportGenerator.ts - remove Time Expired color case
c = fs.readFileSync('src/utils/pdfReportGenerator.ts', 'utf8');
c = c.replace(/else if \(val === 'Time Expired'\) data\.cell\.styles\.textColor = \[180, 83, 9\];\r?\n/, '');
fs.writeFileSync('src/utils/pdfReportGenerator.ts', c);
console.log('Fixed pdfReportGenerator.ts');

// Fix all data files - change 'Time Expired' to 'In Progress' in sample data AND logic
const dataFiles = [
  'src/data/vrrpData.ts',
  'src/data/cafdrirpData.ts',
  'src/data/cibrrData.ts',
  'src/data/ipcpData.ts',
  'src/data/kbsHelper.ts',
  'src/data/kdridpData.ts',
  'src/data/uhbpData.ts',
  'src/data/utmidpData.ts',
];
for (const f of dataFiles) {
  if (fs.existsSync(f)) {
    c = fs.readFileSync(f, 'utf8');
    const before = c;
    c = c.replace(/'Time Expired'/g, "'In Progress'");
    c = c.replace(/"Time Expired"/g, '"In Progress"');
    if (c !== before) {
      fs.writeFileSync(f, c);
      console.log(`Fixed ${f}`);
    }
  }
}

// Also fix vrrpData.ts logic where 'expired' keyword maps to Time Expired
c = fs.readFileSync('src/data/vrrpData.ts', 'utf8');
const before = c;
c = c.replace(/if \(delayedStatus\.toLowerCase\(\)\.includes\('expired'\)\) status = 'In Progress';/, '');
c = c.replace(/if \(delayedStatus\.toLowerCase\(\)\.includes\('expired'\)\)/g, 'if (false)');
if (c !== before) {
  fs.writeFileSync('src/data/vrrpData.ts', c);
  console.log('Fixed vrrpData.ts expired logic');
}

console.log('All fixes applied');
