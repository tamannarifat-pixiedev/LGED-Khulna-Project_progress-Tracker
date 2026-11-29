/**
 * Local test harness for apps-script/Code.gs
 *
 * The Apps Script file cannot run in Node as-is, because it uses the Google
 * Apps Script runtime (SpreadsheetApp, ContentService, ...). This harness
 * loads the file, replaces those globals with a small in-memory mock of a
 * spreadsheet, and then exercises read / upsert / delete / seed so the row
 * mapping and the tab handling can be verified without deploying anything.
 *
 * Run with:  node apps-script/mock-test.mjs
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const code = readFileSync(join(here, 'Code.gs'), 'utf8');

// ---------------------------------------------------------------------------
//  Minimal in-memory spreadsheet
// ---------------------------------------------------------------------------

class FakeSheet {
  constructor(name) {
    this.name = name;
    this.values = [];
    this.frozenRows = 0;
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

  getName() {
    return this.name;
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
          const source = values[r] || [];
          const target = row - 1 + r;
          while (self.values.length <= target) self.values.push([]);
          const line = self.values[target];
          for (let c = 0; c < numCols; c++) {
            line[col - 1 + c] = source[c] ?? '';
          }
        }
      },
      clearContent() {
        for (let r = 0; r < numRows; r++) {
          const target = row - 1 + r;
          if (self.values[target]) {
            for (let c = 0; c < numCols; c++) {
              self.values[target][col - 1 + c] = '';
            }
          }
        }
      },
    };
  }

  setFrozenRows(n) {
    this.frozenRows = n;
  }
}

class FakeSpreadsheet {
  constructor() {
    this.sheets = [new FakeSheet('Sheet1')];
  }

  getSheetByName(name) {
    return this.sheets.find((s) => s.name === name) || null;
  }

  getSheets() {
    return this.sheets;
  }

  insertSheet(name) {
    const sheet = new FakeSheet(name);
    this.sheets.push(sheet);
    return sheet;
  }

  deleteSheet(sheet) {
    this.sheets = this.sheets.filter((s) => s !== sheet);
  }
}

const spreadsheet = new FakeSpreadsheet();
let lastOutput = null;

const sandbox = {
  SpreadsheetApp: {
    getActiveSpreadsheet: () => spreadsheet,
    openById: () => spreadsheet,
  },
  ContentService: {
    MimeType: { JSON: 'application/json' },
    createTextOutput: (text) => {
      lastOutput = text;
      return { setMimeType: () => ({ getContent: () => text }) };
    },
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

// ---------------------------------------------------------------------------
//  Test data
// ---------------------------------------------------------------------------

const project = {
  id: 'p-01',
  code: '03',
  shortName: 'VRRP',
  fullName: 'Village Road Rehabilitation Project',
  district: 'Khulna',
  reportingMonth: 'October / 2026',
  financialYear: '2025-26',
  currencyUnit: 'BDT',
  groupingLabel: 'Upazila',
  description: 'Test project',
  cashInHand: 12345,
  fundEntries: [{ id: 'f1', date: '2026-01-01', amount: 500, note: 'n' }],
  updatedAt: '2026-01-01T00:00:00.000Z',
  schemes: [
    {
      id: 's-01',
      slNo: '1',
      groupName: 'Paikgachha',
      subGroup: 'Union Road',
      financialYear: '2025-26',
      approvalDate: '01/02/2025',
      packageNo: 'PKG-1',
      tenderId: 'T-1',
      schSlNo: '1',
      roadId: 'R-1',
      schemeName: 'Road construction',
      contractor: 'ABC Ltd',
      startChainage: '0',
      endChainage: '10',
      lengthKm: 10,
      lengthM: 0,
      nos: 0,
      estimatedCost: 1000000,
      contractAmount: 950000,
      lessAbovePct: '5',
      amountPaid: 400000,
      remainingPayment: 550000,
      workStartDate: '01/03/2025',
      workCompletionDate: '30/06/2025',
      revisedCompletionDate: '',
      actualCompletionDate: '',
      billType: '',
      physicalProgress: 40,
      financialProgress: 42.1,
      status: 'In Progress',
      remarks: 'on track',
      departmentalMaterial: 12000,
      updatedByName: 'Md. Rahim',
      updatedAt: '2026-11-29T10:00:00.000Z',
    },
    {
      id: 's-02',
      slNo: '2',
      groupName: 'Paikgachha',
      schemeName: 'Bridge construction',
      contractor: 'XYZ Ltd',
      lengthKm: 0,
      lengthM: 25,
      nos: 1,
      estimatedCost: 500000,
      contractAmount: 480000,
      amountPaid: 480000,
      remainingPayment: 0,
      physicalProgress: 100,
      financialProgress: 100,
      status: 'Completed',
      remarks: 'done',
    },
  ],
};

// The office key that the bridge expects (read from the script itself).
const OFFICE_KEY = /var SHARED_SECRET = '([^']*)'/.exec(code)?.[1] ?? '';

function call(action, extra = {}, key = OFFICE_KEY) {
  lastOutput = null;
  sandbox.doPost({
    postData: { contents: JSON.stringify({ action, key, ...extra }) },
  });
  const body = JSON.parse(lastOutput);
  if (!body.ok) throw new Error(`${action} failed: ${body.error}`);
  return body.data;
}

/** Calls the bridge and returns the raw response (ok may be false). */
function rawCall(payload) {
  lastOutput = null;
  sandbox.doPost({ postData: { contents: JSON.stringify(payload) } });
  return JSON.parse(lastOutput);
}

const results = [];
function check(label, condition, detail = '') {
  results.push({ label, pass: Boolean(condition), detail });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${label}${detail ? `  -> ${detail}` : ''}`);
}


// 0. The office key guards the bridge
check('the script defines an office key', OFFICE_KEY.length > 0, OFFICE_KEY);
const noKey = rawCall({ action: 'read' });
check('a request without the key is rejected', noKey.ok === false);
check(
  'the rejection explains that the tracker is locked',
  /locked/i.test(noKey.error || ''),
  noKey.error
);
const wrongKey = rawCall({ action: 'read', key: 'definitely-wrong-key' });
check('a request with a wrong key is rejected', wrongKey.ok === false);
check(
  'the rejection says the key is not correct',
  /not correct/i.test(wrongKey.error || ''),
  wrongKey.error
);
const noKeyWrite = rawCall({ action: 'upsert', project, key: '' });
check('a write without the key is rejected', noKeyWrite.ok === false);

// 1. Read on an empty sheet
let read = call('read');
check('read on empty sheet returns no projects', read.projects.length === 0);
check('read reports not initialized', read.initialized === false);

// 2. Upsert
const upserted = call('upsert', { project, editorName: 'Md. Rahim' });
check('upsert creates the project tab', upserted.tabName === '03. VRRP', upserted.tabName);
check('upsert writes both scheme rows', upserted.schemeCount === 2, String(upserted.schemeCount));

// 3. Read back
read = call('read');
check('read returns 1 project', read.projects.length === 1);
const back = read.projects[0];
check('project id round-trips', back.id === 'p-01');
check('shortName round-trips', back.shortName === 'VRRP');
check('cashInHand round-trips', back.cashInHand === 12345, String(back.cashInHand));
check('fundEntries round-trip', Array.isArray(back.fundEntries) && back.fundEntries.length === 1);
check('editor name is stored', back.updatedByName === 'Md. Rahim', String(back.updatedByName));
check('schemes round-trip', back.schemes.length === 2, String(back.schemes.length));

const s1 = back.schemes.find((s) => s.id === 's-01');
const s2 = back.schemes.find((s) => s.id === 's-02');
check('scheme 1 name round-trips', s1?.schemeName === 'Road construction');
check('scheme 1 numbers round-trip', s1?.lengthKm === 10 && s1?.estimatedCost === 1000000);
check('scheme 1 progress round-trips', s1?.physicalProgress === 40 && s1?.financialProgress === 42.1);
check('scheme 1 status round-trips', s1?.status === 'In Progress');
check('scheme 1 remarks round-trip', s1?.remarks === 'on track');
check('scheme 2 status round-trips', s2?.status === 'Completed');
check(
  'scheme 1 editor name round-trips',
  s1?.updatedByName === 'Md. Rahim',
  String(s1?.updatedByName)
);
check(
  'scheme 1 update time round-trips',
  s1?.updatedAt === '2026-11-29T10:00:00.000Z',
  String(s1?.updatedAt)
);
check('scheme 2 lengthM round-trips', s2?.lengthM === 25);

// Status values from older sheets may use inconsistent capitalization.
const statusColumn = sandbox.SCHEME_HEADERS.indexOf('status');
const progressColumn = sandbox.SCHEME_HEADERS.indexOf('physicalProgress');
function parseStatus(status, physicalProgress) {
  const row = Array(sandbox.SCHEME_HEADERS.length).fill('');
  row[statusColumn] = status;
  row[progressColumn] = physicalProgress;
  return sandbox.parseSchemeRows_([sandbox.SCHEME_HEADERS, row], 'p-status')[0].status;
}
check('lowercase completed status is normalized', parseStatus('completed', 40) === 'Completed');
check('lowercase in-progress status is normalized', parseStatus('in progress', 40) === 'In Progress');
check(
  'other valid statuses are normalized without changing their meaning',
  parseStatus('not started', 0) === 'Not Started' &&
    parseStatus('time expired', 10) === 'Time Expired'
);

// 4. Update the same project (must reuse the same tab, not create a second one)
const updated = { ...project, shortName: 'VRRP II', updatedAt: '2026-02-02T00:00:00.000Z' };
const upserted2 = call('upsert', { project: updated, editorName: 'Md. Sarker' });
check('update reuses the existing tab', upserted2.tabName === '03. VRRP', upserted2.tabName);
read = call('read');
check('update does not duplicate the project', read.projects.length === 1, String(read.projects.length));
check('update is reflected', read.projects[0].shortName === 'VRRP II');
check('update keeps the tab name', read.projects[0].schemes.length === 2);

// 5. Seed with two projects
call('seed', {
  projects: [
    project,
    { ...project, id: 'p-02', code: '06', shortName: 'CAFDRIRP', schemes: [project.schemes[0]] },
  ],
});
read = call('read');
check('seed creates 2 projects', read.projects.length === 2, String(read.projects.length));
check('seed keeps distinct tabs', new Set(read.projects.map((p) => p.shortName)).size === 2);

// 6. Delete one project
call('delete', { projectId: 'p-02' });
read = call('read');
check('delete removes the project', read.projects.length === 1, String(read.projects.length));
check('delete removes its tab', !spreadsheet.getSheetByName('06. CAFDRIRP'));

// 6b. An old tab without the attribution columns is migrated on read
{
  // The tab that the index actually points at
  const currentTabName = call('read').projects[0].schemes.length ? '03. VRRP' : null;
  const liveTab = spreadsheet
    .getSheets()
    .find((s) => s.getName() === currentTabName || s.getName() === '03. VRRP');
  const tab = liveTab;

  const fullHeader = tab.getDataRange().getValues()[0];
  const oldHeader = fullHeader.slice(0, fullHeader.length - 2); // no updatedByName / updatedAt
  const bodyRows = tab.getDataRange().getValues().slice(1);
  tab.clearContents();
  tab.getRange(1, 1, 1 + bodyRows.length, oldHeader.length).setValues([oldHeader].concat(bodyRows));

  const readBack = call('read');
  const newHeader = tab.getDataRange().getValues()[0];
  check(
    'an old tab gets the updatedByName column',
    newHeader.indexOf('updatedByName') >= 0,
    `col ${newHeader.indexOf('updatedByName')}`
  );
  check(
    'an old tab gets the updatedAt column',
    newHeader.indexOf('updatedAt') >= 0,
    `col ${newHeader.indexOf('updatedAt')}`
  );
  check(
    'the data of an old tab survives the migration',
    readBack.projects[0]?.schemes?.length === 2,
    String(readBack.projects[0]?.schemes?.length)
  );
}

// 6c. Seeding twice must not create duplicate tabs
{
  const before = spreadsheet.getSheets().map((s) => s.getName());
  call('seed', { projects: [project] });
  const after = spreadsheet.getSheets().map((s) => s.getName());
  const duplicates = after.filter((n) => n.endsWith('(2)'));
  check('seeding twice creates no duplicate tab', duplicates.length === 0, duplicates.join(', '));
  check(
    'seeding twice keeps the same number of tabs',
    after.length === before.length,
    `${before.length} -> ${after.length}`
  );
}

// 7. Error handling - unknown action
sandbox.doPost({ postData: { contents: JSON.stringify({ action: 'nope' }) } });
const errorBody = JSON.parse(lastOutput);
check('unknown action returns ok:false', errorBody.ok === false);
check('unknown action has an error message', typeof errorBody.error === 'string');

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log('FAILED:', failed.map((f) => f.label).join(' | '));
  process.exit(1);
}
