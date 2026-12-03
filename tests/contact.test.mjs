// Unit tests for contact form validation and the GitHub issue URL builder (FR-10, AC-09, AC-10, AC-11, NFR-05).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ISSUE_URL, LIMITS, MAX_TITLE_LENGTH, MAX_BODY_LENGTH, MAX_URL_LENGTH,
  FALLBACK_LABELS, charCount, normalizeInput, truncate, validateContact, buildIssueBody, buildIssueUrl
} from '../assets/js/contact.js';
import { lookup } from '../assets/js/i18n.js';
import { LANGS, dict } from './helpers.mjs';

const OK_TOPIC = 'Сайт туралы сұрақ';
const OK_MESSAGE = 'Сәлеметсіз бе! Сайтыңыз ұнады.';

/** Parses an issue URL and returns { base, keys, title, body }. */
function parseIssue(url) {
  const u = new URL(url);
  return { base: `${u.origin}${u.pathname}`, keys: [...u.searchParams.keys()], title: u.searchParams.get('title'), body: u.searchParams.get('body') };
}

test('FR-10 AC-10: validateContact reports required / too short / too long with the right i18n keys', () => {
  assert.deepEqual(validateContact({}).errors, {
    topic: 'form.errors.topicRequired', message: 'form.errors.messageRequired'
  });
  assert.deepEqual(validateContact({ topic: '   ', message: '\n\t ' }).errors, {
    topic: 'form.errors.topicRequired', message: 'form.errors.messageRequired'
  }, 'whitespace only counts as empty');
  assert.deepEqual(validateContact({ topic: 'ab', message: 'too short' }).errors, {
    topic: 'form.errors.topicTooShort', message: 'form.errors.messageTooShort'
  });
  assert.deepEqual(validateContact({ name: 'я'.repeat(61), topic: 'т'.repeat(101), message: 'ж'.repeat(1001) }).errors, {
    name: 'form.errors.nameTooLong', topic: 'form.errors.topicTooLong', message: 'form.errors.messageTooLong'
  });
});

test('FR-10 AC-10: length limits are inclusive and counted in characters (Kazakh letters, emoji)', () => {
  assert.deepEqual(LIMITS, { name: { min: 0, max: 60 }, topic: { min: 3, max: 100 }, message: { min: 10, max: 1000 } });
  const edge = validateContact({ name: 'ұ'.repeat(60), topic: 'әғқ', message: 'ө'.repeat(10) });
  assert.equal(edge.valid, true, JSON.stringify(edge.errors));
  const max = validateContact({ topic: 'қ'.repeat(100), message: 'і'.repeat(1000) });
  assert.equal(max.valid, true);
  // An emoji is one character for the visitor, two UTF-16 units for JS.
  assert.equal(charCount('😀😀😀'), 3);
  assert.equal(validateContact({ topic: '😀😀😀', message: '😀'.repeat(10) }).valid, true);
  assert.equal(validateContact({ topic: '😀😀', message: '😀'.repeat(9) }).valid, false);
  // Inner whitespace of the topic is collapsed before counting.
  assert.equal(validateContact({ topic: 'a     b', message: OK_MESSAGE }).values.topic, 'a b');
  assert.equal(validateContact({ topic: 'a  b', message: OK_MESSAGE }).valid, true);
});

test('AC-10 FR-08: every validation message exists in kk, ru and en and is written in that language', () => {
  const expected = {
    kk: { topicRequired: 'Тақырыпты жазыңыз.', messageTooShort: 'Хабарлама кемінде 10 таңбадан тұруы керек.' },
    ru: { topicRequired: 'Укажите тему.', messageTooShort: 'Сообщение должно содержать не менее 10 символов.' },
    en: { topicRequired: 'Please enter a topic.', messageTooShort: 'The message must be at least 10 characters long.' }
  };
  const allKeys = new Set();
  for (const input of [{}, { topic: 'ab', message: 'short' }, { name: 'x'.repeat(61), topic: 'x'.repeat(101), message: 'x'.repeat(1001) }]) {
    Object.values(validateContact(input).errors).forEach((k) => allKeys.add(k));
  }
  assert.equal(allKeys.size, 7, 'seven distinct error keys');
  for (const lang of LANGS) {
    const d = dict(lang);
    for (const key of allKeys) {
      const text = lookup(d, key);
      assert.equal(typeof text, 'string', `${lang}:${key}`);
      if (lang === 'en') assert.match(text, /^[\x20-\x7E]+$/, `en:${key} is English`);
      else assert.match(text, /[Ѐ-ӿ]/, `${lang}:${key} is Cyrillic`);
      if (lang === 'ru') assert.doesNotMatch(text, /[әғқңөұүһі]/, `ru:${key} has no Kazakh-only letters`);
    }
    assert.equal(lookup(d, 'form.errors.topicRequired'), expected[lang].topicRequired);
    assert.equal(lookup(d, 'form.errors.messageTooShort'), expected[lang].messageTooShort);
    // Numbers in the messages match the real limits.
    assert.match(lookup(d, 'form.errors.nameTooLong'), /60/);
    assert.match(lookup(d, 'form.errors.topicTooLong'), /100/);
    assert.match(lookup(d, 'form.errors.messageTooLong'), /1000/);
  }
});

test('NFR-05: normalizeInput trims, unifies line breaks and replaces lone surrogates; truncate counts code points', () => {
  assert.equal(normalizeInput('  a\r\nb\rc  '), 'a\nb\nc');
  assert.equal(normalizeInput(null), '');
  assert.equal(normalizeInput('x\uD800y'), 'x�y');
  assert.doesNotThrow(() => encodeURIComponent(normalizeInput('bad \uDC00 surrogate')));
  assert.equal(truncate('Сәлем', 10), 'Сәлем');
  assert.equal(truncate('абвгд', 3), 'аб…');
  assert.equal(charCount(truncate('😀'.repeat(10), 5)), 5);
  assert.equal(truncate('abc', 1), 'a');
});

test('AC-09 FR-10: buildIssueUrl targets the site repository and round-trips Cyrillic / Kazakh text', () => {
  const values = { name: 'Әлия', topic: OK_TOPIC, message: OK_MESSAGE };
  const url = buildIssueUrl(values, { labels: { from: 'Кімнен', footer: 'Сайттағы байланыс формасы арқылы дайындалды.' } });
  assert.equal(ISSUE_URL, 'https://github.com/YelnurShh/se-website/issues/new');
  const issue = parseIssue(url);
  assert.equal(issue.base, ISSUE_URL);
  assert.deepEqual(issue.keys, ['title', 'body']);
  assert.equal(issue.title, OK_TOPIC);
  assert.equal(issue.body, `${OK_MESSAGE}\n\nКімнен: Әлия\n\n---\nСайттағы байланыс формасы арқылы дайындалды.`);
  assert.match(url, /^[\x21-\x7E]+$/, 'URL is pure ASCII (percent-encoded)');
  assert.ok(url.includes('%D0%A1%D0%B0%D0%B9%D1%82'), '"Сайт" is percent-encoded as UTF-8');
  // Without a name there is no "From" line; default English labels are used.
  assert.equal(buildIssueBody({ message: 'Hello there!' }), 'Hello there!\n\n---\nPrepared with the contact form on the website.');
});

test('AC-11 NFR-05: & # < > " and <script> are only URL-encoded and cannot inject extra parameters', () => {
  const topic = 'Q&A #1 <b>bold</b> "x"';
  const message = '<script>alert("xss")</script> & body=evil #hash ?q=1 100% done';
  const url = buildIssueUrl({ topic, message });
  const query = url.slice(url.indexOf('?') + 1);
  for (const ch of ['<', '>', '"', '#', ' ']) assert.ok(!query.includes(ch), `raw ${JSON.stringify(ch)} in query`);
  assert.equal(query.split('&').length, 2, 'only the title and body separators are raw "&"');
  const issue = parseIssue(url);
  assert.deepEqual(issue.keys, ['title', 'body']);
  assert.equal(issue.title, topic);
  assert.ok(issue.body.startsWith(message));
  assert.ok(query.includes('%3Cscript%3E'));
});

test('AC-09 NFR-05: title, body and whole URL are length-limited, also for long Cyrillic text', () => {
  assert.equal(MAX_TITLE_LENGTH, 100);
  assert.equal(MAX_BODY_LENGTH, 1200);
  assert.equal(MAX_URL_LENGTH, 7500);

  const long = buildIssueUrl({ topic: 'Т'.repeat(150), message: 'М'.repeat(1000), name: 'Н'.repeat(60) });
  const issue = parseIssue(long);
  assert.equal(charCount(issue.title), 100);
  assert.ok(issue.title.endsWith('…'));
  assert.ok(charCount(issue.body) <= 1200, `body ${charCount(issue.body)} chars`);
  assert.ok(long.length <= 7500, `URL ${long.length} chars`);

  // A worst case: 4-byte characters grow 12x when encoded; the body is shrunk until the URL fits.
  const emoji = buildIssueUrl({ topic: 'Emoji', message: '😀'.repeat(1000) });
  assert.ok(emoji.length <= 7500, `emoji URL ${emoji.length}`);
  assert.doesNotThrow(() => decodeURIComponent(emoji.split('body=')[1]), 'no split surrogate pairs');

  const tight = buildIssueUrl({ topic: 'Сұрақ', message: 'Қ'.repeat(500) }, { maxUrlLength: 600 });
  assert.ok(tight.length <= 600, `custom limit respected (${tight.length})`);
  assert.ok(parseIssue(tight).body.length > 0);
});

test('D-05 AC-09: fallback issue labels (no dictionary loaded yet) are exactly the English dictionary values', () => {
  assert.equal(FALLBACK_LABELS.from, dict('en').form.issueFrom);
  assert.equal(FALLBACK_LABELS.footer, dict('en').form.issueFooter);
});
