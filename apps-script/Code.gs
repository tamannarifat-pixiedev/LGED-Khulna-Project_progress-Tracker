/**
 * =============================================================================
 *  LGED Khulna Progress Tracker  ->  Google Sheets bridge (Apps Script)
 * =============================================================================
 *
 *  WHAT THIS DOES
 *  --------------
 *  The Google Sheet is the database. This script is the small "doorway" between
 *  the browser app and that sheet:
 *
 *    browser  --POST-->  this Apps Script web app  --writes-->  Google Sheet
 *
 *  Because the script runs as the sheet owner, the people using the tracker do
 *  NOT need a Google account, do NOT need to sign in and do NOT need to be
 *  added as editors of the sheet. That is the whole point of this file.
 *
 *  HOW TO DEPLOY (once, by the sheet owner)
 *  ---------------------------------------
 *    1. Open the Google Sheet  ->  Extensions  ->  Apps Script
 *    2. Delete everything in "Code.gs" and paste this whole file.
 *    3. Click "Deploy"  ->  "New deployment"  ->  type "Web app"
 *    4. Execute as:  "Me"          (the sheet owner)
 *       Who has access: "Anyone"   (NOT "Anyone with Google account")
 *    5. Deploy  ->  copy the "Web app URL"
 *    6. Put that URL into the tracker app:
 *          - either paste it in the app: "Google Sheets DB" -> "Script URL"
 *          - or set it in .env  ->  VITE_APPS_SCRIPT_URL="https://script.google.com/..."
 *
 *  ENDPOINTS
 *  ---------
 *    POST  { action: 'read' }                        -> { ok, initialized, projects }
 *    POST  { action: 'upsert', project, editorName } -> writes one project
 *    POST  { action: 'delete', projectId }           -> deletes one project
 *    POST  { action: 'seed',  projects }             -> (re)writes every project
 *
 *    GET   (open the URL in a browser)               -> the same JSON as 'read'
 * =============================================================================
 */

/** The spreadsheet that holds the data. Bound scripts ignore this, but it is
 *  used as a fallback when the script is deployed as a standalone project. */
var SPREADSHEET_ID = '1TVtvPZ-ewZEPVxkfwYJpwVCbE0yxUyeWUdnYveJrUlA';

/** Index tab: one row per project. */
var META_TAB = '_LGED_Projects_Meta';

/**
 * The shared office key.
 *
 * The tracker has NO sign-in: the people who use it do not have a Google
 * account and never log in. Instead this key is the password of the whole
 * tracker:
 *
 *   - the browser asks for it once and keeps it on that device,
 *   - every request to this script carries it,
 *   - a request without the right key is rejected - no data is read and
 *     nothing is written.
 *
 * Share it with the office team privately (WhatsApp / e-mail). The public web
 * link on its own is useless without this key.
 *
 * It can also be changed without redeploying: put a different key into cell B1
 * of a tab named "_LGED_Settings" in the sheet, and that key wins. Delete the
 * tab to fall back to the constant below.
 */
var SHARED_SECRET = 'QYGZ-2L7P-TFWV-EWTT';

/** Optional tab that may hold the office key in cell B1 (see SHARED_SECRET). */
var SETTINGS_TAB = '_LGED_Settings';

/** Columns of the index tab. */
var META_HEADERS = [
  'id', 'code', 'shortName', 'fullName', 'district', 'reportingMonth',
  'financialYear', 'currencyUnit', 'groupingLabel', 'description',
  'cashInHand', 'fundEntriesJson', 'updatedAt', 'tabName', 'updatedByName'
];

/** Columns of every project tab (one row per scheme). */
var SCHEME_HEADERS = [
  'id', 'slNo', 'groupName', 'subGroup', 'financialYear', 'approvalDate',
  'packageNo', 'tenderId', 'schSlNo', 'roadId', 'schemeName', 'contractor',
  'startChainage', 'endChainage', 'lengthKm', 'lengthM', 'nos',
  'estimatedCost', 'contractAmount', 'lessAbovePct', 'amountPaid',
  'remainingPayment', 'workStartDate', 'workCompletionDate',
  'revisedCompletionDate', 'actualCompletionDate', 'billType',
  'physicalProgress', 'financialProgress', 'status', 'remarks',
  'departmentalMaterial', 'updatedByName', 'updatedAt'
];

var VALID_STATUSES = [
  'Completed', 'In Progress', 'Time Expired', 'Cancelled', 'Not Started'
];


// ---------------------------------------------------------------------------
//  Web app entry points
// ---------------------------------------------------------------------------

function doGet(e) {
  try {
    // Even the GET entry point is locked: without the key it must not be able
    // to read a single row.
    var key = (e && e.parameter && e.parameter.key) ? String(e.parameter.key) : '';
    var verdict = checkKey_(key);
    if (!verdict.ok) return json_({ ok: false, error: verdict.error });

    return json_({
      ok: true,
      action: 'read',
      message: 'Send POST requests with {"action":"read"} from the tracker app.',
      data: readProjects_(getSpreadsheet_())
    });
  } catch (err) {
    return json_({ ok: false, error: errorText_(err) });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);

    // The office key guards every single action - reading and writing alike.
    var verdict = checkKey_(payload.key || '');
    if (!verdict.ok) return json_({ ok: false, error: verdict.error });

    var action = String(payload.action || 'read').toLowerCase();
    var ss = getSpreadsheet_();

    if (action === 'read') {
      return json_({ ok: true, action: action, data: readProjects_(ss) });
    }
    if (action === 'upsert') {
      return json_({
        ok: true,
        action: action,
        data: upsertProject_(ss, payload.project || {}, payload.editorName || '')
      });
    }
    if (action === 'delete') {
      return json_({
        ok: true,
        action: action,
        data: deleteProject_(ss, payload.projectId || '')
      });
    }
    if (action === 'seed') {
      return json_({
        ok: true,
        action: action,
        data: seedProjects_(ss, payload.projects || [])
      });
    }
    return json_({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return json_({ ok: false, error: errorText_(err) });
  }
}

// ---------------------------------------------------------------------------
//  Small helpers
// ---------------------------------------------------------------------------

function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function errorText_(err) {
  if (!err) return 'Unknown error';
  if (err.message) return String(err.message);
  return String(err);
}

// ---------------------------------------------------------------------------
//  The office key
// ---------------------------------------------------------------------------

/**
 * Returns the key that the tracker must present.
 *
 * The key in cell B1 of the "_LGED_Settings" tab wins over the constant in
 * this file, so the office can change it without redeploying the script.
 */
function expectedKey_(ss) {
  try {
    var sheet = (ss || getSpreadsheet_()).getSheetByName(SETTINGS_TAB);
    if (sheet) {
      var fromSheet = str_(sheet.getRange('B1').getValue()).trim();
      if (fromSheet) return fromSheet;
    }
  } catch (err) {
    // Fall through to the constant.
  }
  return str_(SHARED_SECRET).trim();
}

/**
 * Checks the key that came with the request.
 *
 * Returns { ok: true } when it matches, otherwise { ok: false, error: ... }
 * with a message the app can show to the user.
 */
function checkKey_(provided) {
  var expected = expectedKey_(null);
  if (!expected) {
    // No key configured at all - the bridge is open. This only happens if the
    // office deliberately clears it.
    return { ok: true };
  }

  var given = str_(provided).trim();
  if (!given) {
    return {
      ok: false,
      error: 'This tracker is locked. Please enter the office key to continue.'
    };
  }
  if (given !== expected) {
    return {
      ok: false,
      error: 'The office key is not correct. Please check it and try again.'
    };
  }
  return { ok: true };
}

function getSpreadsheet_() {
  try {
    var active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (e) {
    // not a bound script - fall through
  }
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

/** Removes characters Google Sheets does not allow in a tab name. */
function sanitizeTabName_(raw, usedNames) {
  var cleaned = String(raw || '')
    .replace(/[\\/?*[\]:]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || cleaned === META_TAB) cleaned = 'Project';
  cleaned = cleaned.substring(0, 95);
  var candidate = cleaned;
  var counter = 2;
  while (usedNames[candidate]) {
    var suffix = ' (' + counter + ')';
    candidate = cleaned.substring(0, 95 - suffix.length) + suffix;
    counter += 1;
  }
  usedNames[candidate] = true;
  return candidate;
}

function ensureSheet_(ss, title) {
  var existing = ss.getSheetByName(title);
  if (existing) return existing;
  var created = ss.insertSheet(title);
  created.setFrozenRows(1);
  return created;
}

function usedTabNames_(ss) {
  var used = {};
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    used[sheets[i].getName()] = true;
  }
  return used;
}

function str_(v) {
  if (v === null || v === undefined) return '';
  return String(v);
}

function num_(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    var cleaned = v.replace(/,/g, '').trim();
    if (!cleaned) return 0;
    var n = Number(cleaned);
    return isFinite(n) ? n : 0;
  }
  return 0;
}

// ---------------------------------------------------------------------------
//  Row <-> object mapping
// ---------------------------------------------------------------------------

function projectToMetaRow_(project, tabName, editorName) {
  return [
    str_(project.id),
    str_(project.code),
    str_(project.shortName),
    str_(project.fullName),
    str_(project.district),
    str_(project.reportingMonth),
    str_(project.financialYear),
    str_(project.currencyUnit) || 'BDT',
    str_(project.groupingLabel) || 'Upazila',
    str_(project.description),
    num_(project.cashInHand),
    JSON.stringify(project.fundEntries || []),
    str_(project.updatedAt) || new Date().toISOString(),
    tabName,
    str_(editorName) || str_(project.updatedByName)
  ];
}

function schemeToRow_(s) {
  return [
    str_(s.id), str_(s.slNo), str_(s.groupName), str_(s.subGroup),
    str_(s.financialYear), str_(s.approvalDate), str_(s.packageNo),
    str_(s.tenderId), str_(s.schSlNo), str_(s.roadId), str_(s.schemeName),
    str_(s.contractor), str_(s.startChainage), str_(s.endChainage),
    num_(s.lengthKm), num_(s.lengthM), num_(s.nos), num_(s.estimatedCost),
    num_(s.contractAmount), str_(s.lessAbovePct), num_(s.amountPaid),
    num_(s.remainingPayment), str_(s.workStartDate), str_(s.workCompletionDate),
    str_(s.revisedCompletionDate), str_(s.actualCompletionDate), str_(s.billType),
    num_(s.physicalProgress), num_(s.financialProgress), str_(s.status),
    str_(s.remarks), num_(s.departmentalMaterial),
    str_(s.updatedByName), str_(s.updatedAt)
  ];
}

/**
 * Makes sure the header row of a project tab has all the current columns.
 *
 * Older tabs were written with fewer columns (no "updatedByName" /
 * "updatedAt"), so the two extra columns are appended to the existing header.
 * The operation is idempotent - it only writes when a column is missing.
 */
function ensureSchemeHeader_(tab) {
  var rows = tab.getDataRange().getValues();
  if (!rows || !rows.length) return false;

  var header = rows[0].map(function (h) { return str_(h).trim(); });
  var hasEditor = header.indexOf('updatedByName') >= 0;
  var hasTime = header.indexOf('updatedAt') >= 0;
  if (hasEditor && hasTime) return false;

  // The existing columns are the same ones, in the same order, plus the new
  // ones at the end - so the current header row can simply be written.
  tab.getRange(1, 1, 1, SCHEME_HEADERS.length).setValues([SCHEME_HEADERS]);
  return true;
}

function parseSchemeRows_(rows, projectId) {
  var schemes = [];
  if (!rows || rows.length < 2) return schemes;

  var header = rows[0].map(function (h) { return str_(h).trim(); });
  var colIndex = {};
  header.forEach(function (h, i) { if (h) colIndex[h] = i; });

  function get(row, key) {
    var idx = colIndex[key];
    return idx === undefined ? undefined : row[idx];
  }

  for (var i = 1; i < rows.length; i++) {
    var row = rows[i];
    if (!row) continue;
    var empty = true;
    for (var c = 0; c < row.length; c++) {
      if (str_(row[c]).trim() !== '') { empty = false; break; }
    }
    if (empty) continue;

    var rawStatus = str_(get(row, 'status')).trim();
    var status = '';
    var rawStatusLower = rawStatus.toLowerCase();
    for (var statusIndex = 0; statusIndex < VALID_STATUSES.length; statusIndex++) {
      if (VALID_STATUSES[statusIndex].toLowerCase() === rawStatusLower) {
        status = VALID_STATUSES[statusIndex];
        break;
      }
    }
    if (!status) {
      status = num_(get(row, 'physicalProgress')) >= 100 ? 'Completed' : 'In Progress';
    }

    schemes.push({
      id: str_(get(row, 'id')).trim() || projectId + '-row-' + i,
      slNo: str_(get(row, 'slNo')).trim(),
      groupName: str_(get(row, 'groupName')).trim() || 'General',
      subGroup: str_(get(row, 'subGroup')).trim(),
      financialYear: str_(get(row, 'financialYear')).trim(),
      approvalDate: str_(get(row, 'approvalDate')).trim(),
      packageNo: str_(get(row, 'packageNo')).trim(),
      tenderId: str_(get(row, 'tenderId')).trim(),
      schSlNo: str_(get(row, 'schSlNo')).trim(),
      roadId: str_(get(row, 'roadId')).trim(),
      schemeName: str_(get(row, 'schemeName')).trim() || 'Unnamed Scheme',
      contractor: str_(get(row, 'contractor')).trim(),
      startChainage: str_(get(row, 'startChainage')).trim(),
      endChainage: str_(get(row, 'endChainage')).trim(),
      lengthKm: num_(get(row, 'lengthKm')),
      lengthM: num_(get(row, 'lengthM')),
      nos: num_(get(row, 'nos')),
      estimatedCost: num_(get(row, 'estimatedCost')),
      contractAmount: num_(get(row, 'contractAmount')),
      lessAbovePct: str_(get(row, 'lessAbovePct')).trim(),
      amountPaid: num_(get(row, 'amountPaid')),
      remainingPayment: num_(get(row, 'remainingPayment')),
      workStartDate: str_(get(row, 'workStartDate')).trim(),
      workCompletionDate: str_(get(row, 'workCompletionDate')).trim(),
      revisedCompletionDate: str_(get(row, 'revisedCompletionDate')).trim(),
      actualCompletionDate: str_(get(row, 'actualCompletionDate')).trim(),
      billType: str_(get(row, 'billType')).trim(),
      physicalProgress: num_(get(row, 'physicalProgress')),
      financialProgress: num_(get(row, 'financialProgress')),
      status: status,
      remarks: str_(get(row, 'remarks')).trim(),
      departmentalMaterial: num_(get(row, 'departmentalMaterial')),
      updatedByName: str_(get(row, 'updatedByName')).trim(),
      updatedAt: str_(get(row, 'updatedAt')).trim()
    });
  }
  return schemes;
}

// ---------------------------------------------------------------------------
//  Read
// ---------------------------------------------------------------------------

function readProjects_(ss) {
  var metaSheet = ss.getSheetByName(META_TAB);
  if (!metaSheet) {
    return { initialized: false, projects: [], message: 'The sheet has no index tab yet.' };
  }

  var metaRows = metaSheet.getDataRange().getValues();
  if (!metaRows || metaRows.length < 2) {
    return { initialized: true, projects: [] };
  }

  var header = metaRows[0].map(function (h) { return str_(h).trim(); });
  function idx(name) { return header.indexOf(name); }

  var entries = [];
  for (var i = 1; i < metaRows.length; i++) {
    var row = metaRows[i];
    if (!row) continue;
    var id = str_(row[idx('id')]).trim();
    var shortName = str_(row[idx('shortName')]).trim();
    if (!id || !shortName) continue;

    var fundEntries = [];
    var fundJson = str_(row[idx('fundEntriesJson')]).trim();
    if (fundJson) {
      try {
        var parsed = JSON.parse(fundJson);
        if (parsed && parsed.length) fundEntries = parsed;
      } catch (e) {
        fundEntries = [];
      }
    }

    var tabName = str_(row[idx('tabName')]).trim() ||
      (str_(row[idx('code')]).trim() + '. ' + shortName);

    entries.push({
      project: {
        id: id,
        code: str_(row[idx('code')]).trim(),
        shortName: shortName,
        fullName: str_(row[idx('fullName')]).trim() || shortName,
        district: str_(row[idx('district')]).trim() || 'Khulna',
        reportingMonth: str_(row[idx('reportingMonth')]).trim() || 'October / 2026',
        financialYear: str_(row[idx('financialYear')]).trim() || '2025-26',
        currencyUnit: str_(row[idx('currencyUnit')]).trim() === 'Lakh' ? 'Lakh' : 'BDT',
        groupingLabel: str_(row[idx('groupingLabel')]).trim() || 'Upazila',
        description: str_(row[idx('description')]).trim(),
        cashInHand: num_(row[idx('cashInHand')]),
        fundEntries: fundEntries,
        updatedAt: str_(row[idx('updatedAt')]).trim() || new Date().toISOString(),
        updatedByName: str_(row[idx('updatedByName')]).trim()
      },
      tabName: tabName
    });
  }

  var projects = entries.map(function (entry) {
    var tab = ss.getSheetByName(entry.tabName);
    var rows = tab ? tab.getDataRange().getValues() : [];
    // A tab written by an older version of this script may not have the
    // "updatedByName" / "updatedAt" columns yet. Add them now, so that the
    // office can see who changed a row even before the first edit.
    if (tab) {
      ensureSchemeHeader_(tab);
    }
    var p = entry.project;
    return {
      id: p.id,
      code: p.code,
      shortName: p.shortName,
      fullName: p.fullName,
      district: p.district,
      reportingMonth: p.reportingMonth,
      financialYear: p.financialYear,
      currencyUnit: p.currencyUnit,
      groupingLabel: p.groupingLabel,
      description: p.description || undefined,
      cashInHand: p.cashInHand || undefined,
      fundEntries: p.fundEntries.length ? p.fundEntries : undefined,
      updatedAt: p.updatedAt,
      updatedByName: p.updatedByName || undefined,
      schemes: parseSchemeRows_(rows, p.id)
    };
  });

  return { initialized: true, projects: projects };
}



// ---------------------------------------------------------------------------
//  Write
// ---------------------------------------------------------------------------

function upsertProject_(ss, project, editorName) {
  var metaSheet = ensureSheet_(ss, META_TAB);
  var metaRows = metaSheet.getDataRange().getValues();
  if (!metaRows || !metaRows.length) metaRows = [META_HEADERS];

  var header = metaRows[0].map(function (h) { return str_(h).trim(); });
  var idIdx = header.indexOf('id');
  var tabIdx = header.indexOf('tabName');

  var rowIdx = -1;
  if (idIdx >= 0) {
    for (var i = 1; i < metaRows.length; i++) {
      if (str_(metaRows[i][idIdx]).trim() === str_(project.id).trim()) {
        rowIdx = i;
        break;
      }
    }
  }

  var used = usedTabNames_(ss);
  var existingTab = rowIdx >= 0 && tabIdx >= 0 ? str_(metaRows[rowIdx][tabIdx]).trim() : '';
  var tabName = (existingTab && ss.getSheetByName(existingTab))
    ? existingTab
    : sanitizeTabName_(str_(project.code) + '. ' + str_(project.shortName), used);

  var tab = ensureSheet_(ss, tabName);
  var schemeRows = (project.schemes || []).map(schemeToRow_);
  var values = [SCHEME_HEADERS].concat(schemeRows);
  tab.clearContents();
  tab.getRange(1, 1, values.length, SCHEME_HEADERS.length).setValues(values);
  tab.setFrozenRows(1);

  var metaRow = projectToMetaRow_(project, tabName, editorName);
  var bodyRows = metaRows.length > 1 ? metaRows.slice(1) : [];
  if (rowIdx >= 0) {
    bodyRows[rowIdx - 1] = metaRow;
  } else {
    bodyRows.push(metaRow);
  }
  metaSheet.getRange(1, 1, bodyRows.length + 1, META_HEADERS.length)
    .setValues([META_HEADERS].concat(bodyRows));
  metaSheet.setFrozenRows(1);

  return { tabName: tabName, schemeCount: schemeRows.length, updatedAt: metaRow[12] };
}

function deleteProject_(ss, projectId) {
  var metaSheet = ss.getSheetByName(META_TAB);
  if (!metaSheet) return { deleted: false };

  var metaRows = metaSheet.getDataRange().getValues();
  if (!metaRows || metaRows.length < 2) return { deleted: false };

  var header = metaRows[0].map(function (h) { return str_(h).trim(); });
  var idIdx = header.indexOf('id');
  var tabIdx = header.indexOf('tabName');
  if (idIdx < 0) return { deleted: false };

  var rowIdx = -1;
  for (var i = 1; i < metaRows.length; i++) {
    if (str_(metaRows[i][idIdx]).trim() === str_(projectId).trim()) {
      rowIdx = i;
      break;
    }
  }
  if (rowIdx < 0) return { deleted: false };

  var tabName = tabIdx >= 0 ? str_(metaRows[rowIdx][tabIdx]).trim() : '';
  if (tabName) {
    var tab = ss.getSheetByName(tabName);
    if (tab) ss.deleteSheet(tab);
  }

  var bodyRows = metaRows.slice(1).filter(function (_, idx) {
    return idx !== rowIdx - 1;
  });
  metaSheet.getRange(1, 1, bodyRows.length + 1, META_HEADERS.length)
    .setValues([META_HEADERS].concat(bodyRows));

  // setValues() never clears the rows below the written range, so the removed
  // project would still be there for the reader. Blank out the leftovers.
  var leftoverRows = metaRows.length - (bodyRows.length + 1);
  if (leftoverRows > 0) {
    metaSheet.getRange(bodyRows.length + 2, 1, leftoverRows, META_HEADERS.length)
      .clearContent();
  }

  return { deleted: true, tabName: tabName };
}

/** Writes every project from scratch (first run / reset / restore backup). */
function seedProjects_(ss, projects) {
  // Re-use the tab that a project already has, so that seeding twice does not
  // leave stray "… (2)" copies behind.
  var existingTabs = {};
  var metaSheet = ss.getSheetByName(META_TAB);
  if (metaSheet) {
    var metaRows = metaSheet.getDataRange().getValues();
    if (metaRows && metaRows.length > 1) {
      var header = metaRows[0].map(function (h) { return str_(h).trim(); });
      var idIdx = header.indexOf('id');
      var tabIdx = header.indexOf('tabName');
      for (var m = 1; m < metaRows.length; m++) {
        var row = metaRows[m];
        if (!row) continue;
        var pid = idIdx >= 0 ? str_(row[idIdx]).trim() : '';
        var ptab = tabIdx >= 0 ? str_(row[tabIdx]).trim() : '';
        if (pid && ptab) existingTabs[pid] = ptab;
      }
    }
  }

  var used = usedTabNames_(ss);
  var metaRowsOut = [META_HEADERS];
  var keptTabs = {};

  projects.forEach(function (project) {
    var pid = str_(project.id).trim();
    var tabName = existingTabs[pid];

    if (!tabName || !ss.getSheetByName(tabName)) {
      // A new project: pick a free tab name.
      tabName = sanitizeTabName_(str_(project.code) + '. ' + str_(project.shortName), used);
    }
    used[tabName] = true;
    keptTabs[tabName] = true;

    var tab = ensureSheet_(ss, tabName);
    var schemeRows = (project.schemes || []).map(schemeToRow_);
    var values = [SCHEME_HEADERS].concat(schemeRows);
    tab.clearContents();
    tab.getRange(1, 1, values.length, SCHEME_HEADERS.length).setValues(values);
    tab.setFrozenRows(1);
    metaRowsOut.push(projectToMetaRow_(project, tabName, project.updatedByName));
  });

  // Remove the tabs of projects that are no longer part of the sheet.
  var allSheets = ss.getSheets();
  for (var s = 0; s < allSheets.length; s++) {
    var name = allSheets[s].getName();
    if (name === META_TAB || name === SETTINGS_TAB) continue;
    if (keptTabs[name]) continue;
    if (existingTabs && Object.keys(existingTabs).length) {
      var isOld = false;
      for (var key in existingTabs) {
        if (existingTabs[key] === name) { isOld = true; break; }
      }
      if (isOld) ss.deleteSheet(allSheets[s]);
    }
  }

  metaSheet = ensureSheet_(ss, META_TAB);
  metaSheet.clearContents();
  metaSheet.getRange(1, 1, metaRowsOut.length, META_HEADERS.length).setValues(metaRowsOut);
  metaSheet.setFrozenRows(1);

  return {
    projectCount: projects.length,
    schemeCount: projects.reduce(function (acc, p) {
      return acc + ((p.schemes || []).length);
    }, 0)
  };
}
