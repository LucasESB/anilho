const os = require('node:os');
const { spawnSync } = require('node:child_process');

function environment(db) {
  const git = args => spawnSync('git', args, { encoding: 'utf8', cwd: __dirname });
  const revision = git(['rev-parse', 'HEAD']);
  const status = git(['status', '--porcelain']);
  return {
    node: process.version,
    sqlite: db.prepare('SELECT sqlite_version() AS version').get().version,
    os: `${os.platform()} ${os.release()} ${os.arch()}`,
    cpu: os.cpus()[0]?.model,
    revision: revision.status === 0 ? revision.stdout.trim() : null,
    dirty: status.status === 0 ? Boolean(status.stdout.trim()) : null,
  };
}

function timing(samples, warmup) {
  const sorted = [...samples].sort((a, b) => a - b);
  const ms = value => +value.toFixed(2);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return {
    repetitions: sorted.length, warmupMs: warmup.map(ms), median: ms(median),
    min: ms(sorted[0]), max: ms(sorted.at(-1)),
    // A p95 with seven samples would just report the maximum.
    ...(sorted.length >= 20 ? { p95: ms(sorted[Math.ceil(sorted.length * 0.95) - 1]) } : {}),
  };
}

module.exports = { environment, timing };
