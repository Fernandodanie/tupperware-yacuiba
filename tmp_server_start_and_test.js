const { spawn } = require('child_process');
const { setTimeout } = require('timers/promises');
const path = require('path');
const fetch = global.fetch || require('node-fetch');

const cwd = path.resolve(__dirname);
const proc = spawn('node', ['server.js'], {
  cwd,
  env: { ...process.env },
  shell: false,
});

let stdout = '';
let stderr = '';
let ready = false;
let startupError = null;

proc.stdout.on('data', (chunk) => {
  const text = chunk.toString();
  stdout += text;
  process.stdout.write(text);
  if (text.includes('Servidor corriendo')) {
    ready = true;
  }
});
proc.stderr.on('data', (chunk) => {
  const text = chunk.toString();
  stderr += text;
  process.stderr.write(text);
});
proc.on('error', (err) => {
  stderr += err.message;
  startupError = err;
});

(async () => {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline && !ready && proc.exitCode === null) {
    await setTimeout(200);
  }

  const result = {
    startExitCode: proc.exitCode,
    stdout,
    stderr,
    fetchStatus: null,
    fetchBody: null,
    fetchError: null,
  };

  if (!ready && proc.exitCode === null) {
    // maybe server didn't print ready but port may be open; still try
    await setTimeout(500);
  }

  try {
    const response = await fetch('http://127.0.0.1:3000/api/faq', { method: 'GET' });
    result.fetchStatus = response.status;
    const text = await response.text();
    result.fetchBody = text;
  } catch (err) {
    result.fetchError = err.message;
  }

  if (proc.exitCode === null) {
    proc.kill();
  }

  console.log('===RESULT===');
  console.log(JSON.stringify(result, null, 2));
})();
