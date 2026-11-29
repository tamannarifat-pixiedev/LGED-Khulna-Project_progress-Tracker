/**
 * A tiny stand-in for the deployed Apps Script web app.
 *
 * It runs the real `apps-script/Code.gs` inside a mock Apps Script runtime
 * and serves it over HTTP on localhost, so the tracker app can be tested
 * end-to-end (load -> edit -> auto-save -> reload) without deploying the
 * script to Google.
 *
 * Run with:  node apps-script/mock-bridge-server.mjs 8787
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import http from 'node:http';

const here = dirname(fileURLToPath(import.meta.url));
const code = readFileSync(join(here, 'Code.gs'), 'utf8');

class FakeSheet {
  constructor(name) {
    this.name = name;
    this.values = [];
  }
  getName() {
    return this.name;
  }
  getDataRange() {
    const rows = this.values.length ? this.values : [[]];
    const width = Math.max(...rows.map((r) => r.length), 1);
    return {
      getValues: () =>
        rows.map((r) => {
          const copy = r.slice();
          while (copy.length < width) copy.push('');
          return copy;
        }),
    };
  }
  setValues(values) {
    this.values = values.map((r) => r.slice());
  }
  clearContents() {
    this.values = [];
  }
  getRange(row, col, numRows, numCols) {
    const self = this;
    return {
      setValues(values) {
        for (let r = 0; r < numRows; r++) {
          const target = row - 1 + r;
          while (self.values.length <= target) self.values.push([]);
          const line = self.values[target];
          for (let c = 0; c < numCols; c++) line[col - 1 + c] = values[r]?.[c] ?? '';
        }
      },
      clearContent() {
        for (let r = 0; r < numRows; r++) {
          const target = row - 1 + r;
          if (!self.values[target]) continue;
          for (let c = 0; c < numCols; c++) self.values[target][col - 1 + c] = '';
        }
      },
    };
  }
  setFrozenRows() {}
}

const spreadsheet = {
  sheets: [new FakeSheet('Sheet1')],
  getSheetByName(n) {
    return this.sheets.find((s) => s.name === n) || null;
  },
  getSheets() {
    return this.sheets;
  },
  insertSheet(n) {
    const s = new FakeSheet(n);
    this.sheets.push(s);
    return s;
  },
  deleteSheet(s) {
    this.sheets = this.sheets.filter((x) => x !== s);
  },
};

const sandbox = {
  SpreadsheetApp: { getActiveSpreadsheet: () => spreadsheet, openById: () => spreadsheet },
  ContentService: {
    MimeType: { JSON: 'application/json' },
    createTextOutput: (t) => ({ setMimeType: () => ({ getContent: () => t }) }),
  },
  console,
  Date,
  Math,
  JSON,
  String,
  Number,
  isFinite,
  parseInt,
  parseFloat,
  Array,
  Object,
};
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

const port = Number(process.argv[2] || 8787);

http
  .createServer((req, res) => {
    let body = '';
    req.on('data', (c) => {
      body += c;
    });
    req.on('end', () => {
      let out = '';
      try {
        const result = sandbox.doPost({ postData: { contents: body || '{}' } });
        out = result && typeof result.getContent === 'function' ? result.getContent() : '{}';
      } catch (err) {
        out = JSON.stringify({ ok: false, error: String(err && err.message) });
      }
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      });
      res.end(out);
    });
  })
  .listen(port, () => {
    console.log(`mock bridge listening on http://localhost:${port}`);
  });
