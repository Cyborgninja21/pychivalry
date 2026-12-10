import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CODE } from './fields-negative-amount.js';
import { CHECK_KINDS } from './finding.js';
import { LOG_EVIDENCE } from './log-evidence.js';
import { checkFixture, checkText, expectedFindings } from './testing.js';

test(`${CODE} fires on its bad fixture, and only it`, () => {
    const found = checkFixture('fields-negative-amount-bad');
    assert.deepEqual(found, expectedFindings('fields-negative-amount-bad'));
    assert.equal(found.length, 2);
    assert.ok(found.every((f) => f.code === CODE && f.severity === 'error'));
    assert.ok(found.every((f) => f.data['base_game_writes'] === 'remove_short_term_gold'));
});

test(`${CODE} is silent on its good fixture`, () => {
    assert.deepEqual(checkFixture('fields-negative-amount-good'), []);
});

test(`${CODE} rests on the game's own log, for exactly the effects it proves`, () => {
    assert.equal(CHECK_KINDS[CODE].severity, 'error');
    assert.equal(CHECK_KINDS[CODE].catalogue, null);
    assert.match(CHECK_KINDS[CODE].gameOutput ?? '', /planted-defects\/logs\/error\.log\.gz:20/);
    assert.deepEqual([...LOG_EVIDENCE.negativeAmount.keys()], ['add_gold']);
});

test(`${CODE}: only a number below zero, in an effect block, of an effect the evidence lists`, () => {
    const text = [
        'namespace = fixture',
        'fixture.1 = {',
        '\ttheme = diplomacy',
        '\toption = {',
        '\t\tname = a',
        '\t\tADD_GOLD = -5',
        '\t\tadd_gold = -0',
        '\t\tadd_gold = @cost',
        '\t\tadd_gold = { value = -5 }',
        '\t\tadd_gold = $AMOUNT$',
        '\t\tadd_prestige = -10',
        '\t\tadd_gold = -2.5',
        '\t}',
        '}',
        '',
    ].join('\n');
    assert.deepEqual(
        checkText('events/x.txt', text)
            .filter((f) => f.code === CODE)
            .map((f) => [f.range.start.line + 1, f.data['effect'], f.data['amount']]),
        [
            [6, 'add_gold', '-5'],
            [12, 'add_gold', '-2.5'],
        ],
    );
    // Not an effect in a trigger block: there it is an unknown trigger, not this.
    const trigger = checkText(
        'common/scripted_triggers/x.txt',
        'fixture_trigger = { add_gold = -5 }\n',
    );
    assert.deepEqual(
        trigger.filter((f) => f.code === CODE),
        [],
    );
});
