import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CODE } from './fields-value-where-block-expected.js';
import { CHECK_KINDS } from './finding.js';
import { LOG_EVIDENCE } from './log-evidence.js';
import { checkFixture, checkText, expectedFindings } from './testing.js';

test(`${CODE} fires on its bad fixture, and only it`, () => {
    const found = checkFixture('fields-value-where-block-expected-bad');
    assert.deepEqual(found, expectedFindings('fields-value-where-block-expected-bad'));
    assert.equal(found.length, 1);
    assert.ok(found.every((f) => f.code === CODE && f.severity === 'error'));
    assert.ok(found.every((f) => f.data['value_key'] === 'value'));
});

test(`${CODE} is silent on its good fixture`, () => {
    assert.deepEqual(checkFixture('fields-value-where-block-expected-good'), []);
});

test(`${CODE} rests on the game's own log, for exactly the effects it proves`, () => {
    assert.equal(CHECK_KINDS[CODE].severity, 'error');
    assert.equal(CHECK_KINDS[CODE].catalogue, null);
    assert.match(CHECK_KINDS[CODE].gameOutput ?? '', /planted-defects\/logs\/error\.log\.gz:44/);
    assert.deepEqual([...LOG_EVIDENCE.blockOnly.keys()], ['change_fervor']);
});

test(`${CODE}: every value that is not a block is reported, a block never`, () => {
    const text = [
        'fixture_effect = {',
        '\tfaith = {',
        '\t\tchange_fervor = 5',
        '\t\tchange_fervor = @fervor',
        '\t\tchange_fervor = $FERVOR$',
        '\t\tCHANGE_FERVOR = fixture_value',
        '\t\tchange_fervor = { value = 5 }',
        '\t}',
        '}',
        '',
    ].join('\n');
    assert.deepEqual(
        checkText('common/scripted_effects/x.txt', text)
            .filter((f) => f.code === CODE)
            .map((f) => [f.range.start.line + 1, f.data['value']]),
        [
            [3, '5'],
            [4, '@fervor'],
            [5, '$FERVOR$'],
            [6, 'fixture_value'],
        ],
    );
});
