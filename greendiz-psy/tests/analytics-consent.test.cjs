const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

test('PHP journal validation, persistence, receipts, ordering and retention', () => {
  const result = spawnSync(process.env.GDPSY_PHP_BIN || 'php', [path.join(__dirname, 'analytics-consent.test.php')], { encoding: 'utf8' });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.doesNotMatch(result.stdout + result.stderr, /FAIL:|Fatal error:|Warning:|Parse error:/);
  assert.match(result.stdout, /PASS: invalid nonces are rejected/);
});
