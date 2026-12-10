import assert from 'node:assert/strict';
import { test } from 'node:test';
import { committedSpec } from '../spec/testing.js';
import { CODE, themeRuleOf } from './fields-missing-event-theme.js';
import { CHECK_KINDS } from './finding.js';
import { checkFixture, checkText, expectedFindings } from './testing.js';

test(`${CODE} fires on its bad fixture, and only it`, () => {
    const found = checkFixture('fields-missing-event-theme-bad');
    assert.deepEqual(found, expectedFindings('fields-missing-event-theme-bad'));
    assert.equal(found.length, 2);
    assert.ok(found.every((f) => f.code === CODE && f.severity === 'warning'));
    assert.deepEqual(
        found.map((f) => f.message),
        ["Theme missing in event 'fixture.0001'", "Theme missing in event 'fixture.0002'"],
    );
});

test(`${CODE} is silent on its good fixture`, () => {
    assert.deepEqual(checkFixture('fields-missing-event-theme-good'), []);
});

test(`${CODE} rests on its catalogue message, its keywords from part D4 and its kinds from the log's evidence`, () => {
    assert.equal(CHECK_KINDS[CODE].severity, 'warning');
    assert.equal(CHECK_KINDS[CODE].catalogue, 'theme_missing_in_event_X');
    assert.deepEqual(themeRuleOf(committedSpec()), {
        theme: 'theme',
        kindKey: 'type',
        needs: ['character_event'],
        defaultKind: 'character_event',
    });
});

test(`${CODE}: a kind no evidence decides, a kind written as a parameter and an event hidden are not judged`, () => {
    const text = [
        'namespace = fixture',
        'fixture.1 = { type = activity_event desc = fixture.1.desc option = { name = a } }',
        'fixture.2 = { type = $KIND$ desc = fixture.2.desc option = { name = a } }',
        'fixture.3 = { hidden = yes immediate = { add_prestige = 1 } }',
        'fixture.4 = { type = letter_event sender = root desc = d option = { name = a } }',
        '',
    ].join('\n');
    assert.deepEqual(
        checkText('events/x.txt', text).filter((f) => f.code === CODE),
        [],
    );
});

test(`${CODE}: a theme counts whatever its value; an event written hidden = no is shown, and one not in an events folder is not read`, () => {
    const events = [
        'namespace = fixture',
        'fixture.1 = { theme = "" desc = d option = { name = a } }',
        'fixture.2 = { hidden = no desc = d option = { name = a } }',
        'fixture.3 = { scope = faith desc = d option = { name = a } }',
        '',
    ].join('\n');
    assert.deepEqual(
        checkText('events/x.txt', events)
            .filter((f) => f.code === CODE)
            .map((f) => f.data['event']),
        ['fixture.2', 'fixture.3'],
    );
    assert.deepEqual(
        checkText(
            'common/scripted_effects/x.txt',
            'fixture.1 = { desc = d option = { name = a } }\n',
        ).filter((f) => f.code === CODE),
        [],
    );
});
