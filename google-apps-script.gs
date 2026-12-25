// Paste into a private Google Apps Script project. Configure Script Properties first.
function workerRequest(path, data) {
  const props = PropertiesService.getScriptProperties();
  const base = props.getProperty('BACKEND_URL');
  const secret = props.getProperty('WORKER_SECRET');
  if (!base || !secret || !base.startsWith('https://')) throw new Error('Set HTTPS BACKEND_URL and WORKER_SECRET in Script Properties.');
  const response = UrlFetchApp.fetch(base.replace(/\/$/, '') + '/api/worker/' + path, {
    method: 'post', contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + secret },
    payload: JSON.stringify(data || {}), muteHttpExceptions: true,
    followRedirects: false
  });
  if (response.getResponseCode() !== 200) throw new Error('Worker API returned HTTP ' + response.getResponseCode());
  return JSON.parse(response.getContentText());
}

function processEmailQueue() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  const props = PropertiesService.getScriptProperties();
  try {
    // Finish reporting the previous result before ever claiming another email.
    const outstanding = props.getProperty('PENDING_RESULT');
    if (outstanding) {
      workerRequest('result', JSON.parse(outstanding));
      props.deleteProperty('PENDING_RESULT');
      return;
    }
    if (MailApp.getRemainingDailyQuota() < 1) return;
    const job = workerRequest('claim', {}).job;
    if (!job) return;
    const result = {id: job.id, token: job.token, status: 'uncertain', error: 'Send interrupted; check Gmail Sent.'};
    // Persist uncertainty before calling Gmail; a crash will not trigger a duplicate send.
    props.setProperty('PENDING_RESULT', JSON.stringify(result));
    try {
      const options = {to: job.to, subject: job.subject, body: job.text, htmlBody: job.html, name: job.from_name};
      if (job.attachment) options.attachments = [Utilities.newBlob(Utilities.base64Decode(job.attachment.base64), 'application/octet-stream', job.attachment.filename)];
      MailApp.sendEmail(options);
      result.status = 'sent'; result.error = '';
    } catch (error) {
      result.error = 'MailApp did not confirm delivery. Check Gmail and Apps Script executions.';
    }
    props.setProperty('PENDING_RESULT', JSON.stringify(result));
    workerRequest('result', result);
    props.deleteProperty('PENDING_RESULT');
  } finally {
    lock.releaseLock();
  }
}
