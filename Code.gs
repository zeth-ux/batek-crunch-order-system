/**
 * BATEK CRUNCH — Order Page Backend
 * -----------------------------------
 * HOW TO INSTALL / UPDATE:
 * 1. Open your Google Sheet.
 * 2. Click Extensions > Apps Script.
 * 3. Replace everything in "Code.gs" with THIS file's content.
 * 4. Make sure a file called "Index" (HTML) exists with the Index.html content.
 * 5. Save (Ctrl+S / Cmd+S).
 * 6. Deploy > Manage deployments > edit (pencil) your existing deployment >
 *    Version: New version > Deploy.  (Same link keeps working — nothing to re-share.)
 *
 * NOTE: If this is a brand new sheet with old test rows in the wrong format,
 * delete those old test rows first so the new columns line up cleanly.
 */

var NOTIFY_EMAIL = 'setieybakery24@gmail.com';

var FLAVOR_CODES = {
  'Chocolate Almond': 'CA',
  'Milky Horlick': 'MH',
  'Golden Caramel': 'GL',
  'Royale Tiramisu': 'RT'
};

var PAYMENT_STATUS_OPTIONS = ['Unpaid', 'Paid', 'Delivered'];

var ROW_COLOR_A = '#ffffff'; // white
var ROW_COLOR_B = '#f1f1f1'; // light grey

// TEMPORARY — run this once manually to trigger the Gmail permission popup, then delete it.
function testMailPermission() {
  MailApp.sendEmail(NOTIFY_EMAIL, 'Batek Crunch — Permission Test', 'If you got this email, Gmail permission is working.');
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Batek Crunch — Order Now')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Converts full flavour names into short codes, e.g. "Chocolate Almond + Milky Horlick" -> "CA+MH"
function toFlavorCodes(flavorArray) {
  return flavorArray.map(function(f) {
    return FLAVOR_CODES[f] || f; // falls back to full name if something unexpected comes through
  }).join('+');
}

// Ensures the Orders sheet exists with the right headers, and that the
// Payment Status dropdown is always applied — even to a sheet made in an earlier test.
function getOrCreateOrdersSheet(ss) {
  var sheet = ss.getSheetByName('Orders');

  if (!sheet) {
    sheet = ss.insertSheet('Orders');
    sheet.appendRow([
      'Timestamp', 'Order ID', 'Customer Name', 'Phone Number',
      'Fulfillment Type', 'Address', 'Requested Date',
      'Item', 'Flavours', 'Item Price (RM)', 'Qty', 'Line Total (RM)',
      'Payment Status'
    ]);
    sheet.setFrozenRows(1);
  }

  // Payment Status column (12th column = L) — applied EVERY time this runs,
  // not just on creation, so it also fixes a sheet that already existed.
  var rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(PAYMENT_STATUS_OPTIONS, true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange(2, 13, 5000, 1).setDataValidation(rule);

  return sheet;
}

// Figures out whether this new order's rows should be white or grey,
// by checking the color of the previous order's last row.
function getNextOrderColor(sheet, lastDataRow) {
  if (lastDataRow < 2) return ROW_COLOR_A; // very first order ever
  var lastColor = sheet.getRange(lastDataRow, 1).getBackground();
  return (lastColor === ROW_COLOR_B) ? ROW_COLOR_A : ROW_COLOR_B;
}

// Called from the page when the customer hits Submit.
// Writes ONE ROW PER ITEM in the cart, all sharing the same Order ID and same row color.
function submitOrder(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = getOrCreateOrdersSheet(ss);

  var lastDataRow = sheet.getLastRow(); // includes header row
  var rowColor = getNextOrderColor(sheet, lastDataRow);

  var now = new Date();
  var orderId = 'BC-' + Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyMMdd') +
                '-' + lastDataRow; // simple incrementing suffix, shared by every item in this order

  var firstNewRow = lastDataRow + 1;

  data.items.forEach(function(item) {
    sheet.appendRow([
      now,
      orderId,
      data.name,
      data.phone,
      data.fulfillment,
      data.address || '',
      data.date || '',
      item.label,
      toFlavorCodes(item.flavors),
      item.price,
      item.qty,
      item.price * item.qty,
      'Unpaid'
    ]);
  });

  var newRowCount = data.items.length;
  sheet.getRange(firstNewRow, 1, newRowCount, 13).setBackground(rowColor);

  // Force these three columns back to plain numbers every time,
  // in case leftover formatting from old test rows is still stuck on them.
  sheet.getRange(firstNewRow, 10, newRowCount, 1).setNumberFormat('0'); // Item Price
  sheet.getRange(firstNewRow, 11, newRowCount, 1).setNumberFormat('0'); // Qty
  sheet.getRange(firstNewRow, 12, newRowCount, 1).setNumberFormat('0'); // Line Total

  var totalPrice = data.items.reduce(function(sum, item) {
    return sum + (item.price * item.qty);
  }, 0);

  // Email is "best effort" — if it fails (quota, hiccup, etc), the order has ALREADY
  // been saved above, so we must not let an email failure block the customer's success message.
  try {
    sendOrderNotification(orderId, data, totalPrice);
  } catch (err) {
    Logger.log('Email notification failed but order was saved fine: ' + err.message);
  }

  return { orderId: orderId, total: totalPrice };
}

// Emails a clean summary the moment an order comes in
function sendOrderNotification(orderId, data, totalPrice) {
  var itemLines = data.items.map(function(item) {
    return '- ' + item.qty + 'x ' + item.label + ' [' + toFlavorCodes(item.flavors) + '] = RM' + (item.price * item.qty);
  }).join('\n');

  var body =
    'New order received!\n\n' +
    'Order ID: ' + orderId + '\n' +
    'Customer: ' + data.name + '\n' +
    'Phone: ' + data.phone + '\n' +
    'Fulfillment: ' + data.fulfillment + '\n' +
    'Address: ' + (data.address || '-') + '\n' +
    'Requested Date: ' + (data.date || '-') + '\n\n' +
    'Items:\n' + itemLines + '\n\n' +
    'Total: RM' + totalPrice + '\n\n' +
    'Status: Unpaid — waiting for payment proof on WhatsApp.';

  MailApp.sendEmail(NOTIFY_EMAIL, 'Batek Crunch — New Order ' + orderId, body);
}
