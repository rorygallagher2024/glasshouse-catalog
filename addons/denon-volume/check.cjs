// Run from the prototype Glasshouse checkout, passing the add-on IPK path.
const assert = require('node:assert/strict'),
  fs = require('fs'),
  os = require('os'),
  http = require('http');
const lib = (n) => require(process.cwd() + '/server/lib/' + n);
const speaker = lib('speakerbar'),
  receiver = lib('receiverlevel'),
  addons = lib('addons');
const dir = fs.mkdtempSync(os.tmpdir() + '/denon-test-'),
  id = 'denon-volume',
  file = process.argv[2];
let n = 0,
  mode = 'ok',
  volume = -59.5,
  muted = 'off',
  last,
  source,
  audio,
  cec = false,
  revoked = false,
  lost = 0;
const server = http.createServer((req, res) => {
  n++;
  assert.equal(req.url, '/goform/formMainZone_MainZoneXmlStatusLite.xml');
  if (mode === 'redirect') {
    res.writeHead(302, { Location: '/other' });
    return res.end();
  }
  if (mode === 'broken') return res.end('<error/>');
  if (mode === 'slow') return;
  if (mode === 'big') return res.end('x'.repeat(36000));
  res.end(
    '<MainZone><MasterVolume><value>' +
      volume +
      '</value></MasterVolume><Mute><value>' +
      muted +
      '</value></Mute></MainZone>',
  );
});
const get = http.get;
http.get = (opts, cb) => {
  assert.equal(opts.host, '192.168.1.7');
  assert.equal(opts.port, 8080);
  return get({ ...opts, host: '127.0.0.1', port: server.address().port }, cb);
};
function Sub(uri, params, app, handlers) {
  const key = uri.endsWith('/getVolume');
  this.start = () => {
    if (key) audio = handlers.message;
    else source = handlers.message;
  };
  this.stop = () => {
    if (key) audio = null;
    else source = null;
  };
}
const install = (permissions) =>
  new Promise((resolve) => addons.installArchive(id, file, { permissions }, resolve));
const settings = (changes) => addons.setSettings(id, changes, (r) => assert.equal(r.ok, true, r.error));
const emit = () => audio({ volumeStatus: { soundOutput: 'external_arc', cause: 'volumeUp' } });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn) {
  const start = Date.now();
  while (!fn()) {
    if (Date.now() - start > 1800) throw Error('timeout ' + fn);
    await pause(4);
  }
}
async function main() {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  addons.init({
    stateDir: dir,
    revoked: () => revoked,
    installer: { inspectIpk: lib('installer').inspectIpk, installPackage: (f, i, cb) => cb(null) },
    receiverChanged: (t, allow) => {
      receiver.configure(t, Sub, allow);
      speaker.refresh();
    },
  });
  let paired = false,
    ready = false,
    networkStarted = false;
  const networkVolume = {
    target: () => paired,
    isReady: () => ready,
    watchKeys() {},
    powerChanged() {},
    targetChanged: () => false,
    start() {
      networkStarted = true;
    },
    stop() {
      networkStarted = false;
    },
  };
  speaker.init({
    networkVolume,
    device: { available: () => cec, start() {}, stop() {} },
    cecVolume: { hasLog: () => false, start() {}, stop() {} },
    subscription: Sub,
    receiver,
    enabled: () => true,
    setLevel: (v, m, q) => (last = [v, m, q]),
    muted: (v, s, ext) => (last = [v, true, ext]),
    lost: () => lost++,
  });
  assert.equal((await install([])).needsPermission, true);
  const result = await install(['receiverVolume']);
  assert.ok(result.ok, result.error);
  assert.equal(receiver.available(), false);
  for (let ip of ['127.0.0.1', '8.8.8.8', '10.01.1.2', '169.254.1.2']) {
    settings({ receiverEnabled: true, receiverAddress: ip });
    assert.equal(receiver.available(), false);
  }
  settings({ receiverAddress: '192.168.1.7' });
  assert.equal(receiver.available(), true);
  speaker.powerChanged('Active');
  assert.ok(!audio);
  source({ settings: { soundOutput: 'external_arc' } });
  emit();
  await until(() => speaker.level() === 20.5);
  assert.deepEqual(last, [20.5, false, true]);
  assert.equal(n, 1);
  await pause(250);
  assert.equal(n, 1);
  console.log('IPK inspection, opt-in, address checks, quiet read, idle OK');
  volume = -55;
  let t = Date.now();
  for (let i = 0; i < 12; i++) emit();
  await until(() => speaker.level() === 25);
  assert.equal(n, 2);
  console.log('12 rapid events, one read, ms', Date.now() - t);
  let reads = n;
  t = Date.now();
  emit();
  setTimeout(() => {
    volume = -54.5;
  }, 180);
  await until(() => speaker.level() === 25.5);
  assert.equal(n - reads, 2);
  console.log(
    '180ms receiver delay: displayed',
    speaker.level(),
    'after',
    Date.now() - t,
    'ms; reads',
    n - reads,
  );
  volume = -55;
  muted = 'on';
  emit();
  await until(() => last[1]);
  assert.equal(last[2], true);
  for (mode of ['redirect', 'broken', 'big', 'slow']) {
    let l = lost;
    emit();
    await until(() => lost > l);
    assert.equal(speaker.level(), null);
  }
  mode = 'ok';
  muted = 'off';
  emit();
  await until(() => speaker.level() === 25);
  console.log('mute, redirect rejected, malformed, oversized, timeout, recovery OK');
  mode = 'slow';
  let before = n;
  emit();
  await until(() => n > before);
  speaker.powerChanged('Active Standby');
  assert.ok(!audio);
  speaker.powerChanged('Active');
  assert.ok(audio);
  cec = true;
  speaker.refresh();
  assert.ok(!audio);
  cec = false;
  speaker.refresh();
  assert.ok(audio);
  paired = true;
  speaker.refresh();
  assert.ok(networkStarted && !audio);
  ready = true;
  speaker.refresh();
  assert.ok(networkStarted && !audio);
  paired = ready = false;
  speaker.refresh();
  assert.ok(!networkStarted && audio);
  console.log('paired soundbar priority, online and offline OK');
  source({ settings: { soundOutput: 'tv_speaker' } });
  assert.ok(!audio);
  source({ settings: { soundOutput: 'external_arc' } });
  assert.ok(audio);
  revoked = true;
  emit();
  assert.ok(!audio);
  revoked = false;
  settings({ receiverEnabled: false });
  assert.equal(receiver.available(), false);
  console.log('standby, wake, CEC priority, ARC exit, revocation, opt out OK');
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => {
    speaker.shutdown();
    http.get = get;
    server.close();
    fs.rmSync(dir, { force: true, recursive: true });
  });
